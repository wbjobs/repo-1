package executor

import (
	"context"
	"etl-pipeline/models"
	"fmt"
)

type Engine struct{}

func NewEngine() *Engine {
	return &Engine{}
}

func (e *Engine) Execute(ctx context.Context, dag *models.DAG) ([]models.NodeExecutionResult, error) {
	if len(dag.Nodes) == 0 {
		return nil, fmt.Errorf("no nodes in DAG")
	}

	graph := NewGraph(dag)

	nodeOutputs := make(map[string][]models.DataRow)
	executed := make(map[string]bool)
	var results []models.NodeExecutionResult

	inDegree := make(map[string]int)
	allNodes := graph.GetAllNodes()
	for nodeID := range allNodes {
		inDegree[nodeID] = graph.GetInDegree(nodeID)
	}

	var readyQueue []string
	for nodeID, deg := range inDegree {
		if deg == 0 {
			readyQueue = append(readyQueue, nodeID)
		}
	}

	for len(readyQueue) > 0 {
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		default:
		}

		nodeID := readyQueue[0]
		readyQueue = readyQueue[1:]

		if executed[nodeID] {
			continue
		}

		if inDegree[nodeID] > 0 {
			continue
		}

		node := graph.GetNode(nodeID)
		if node == nil {
			continue
		}

		predecessors := graph.GetPredecessors(nodeID)

		var inputs []models.DataRow
		for _, predID := range predecessors {
			if output, exists := nodeOutputs[predID]; exists {
				inputs = append(inputs, output...)
			}
		}

		executor := GetExecutor(node.Type)
		if executor == nil {
			result := models.NodeExecutionResult{
				NodeID:   node.ID,
				NodeType: node.Type,
				Status:   "failed",
				Error:    fmt.Sprintf("unknown node type: %s", node.Type),
			}
			results = append(results, result)
			executed[nodeID] = true
			continue
		}

		output, err := executor.Execute(node, inputs)
		executed[nodeID] = true

		if err != nil {
			result := models.NodeExecutionResult{
				NodeID:   node.ID,
				NodeType: node.Type,
				Status:   "failed",
				Error:    err.Error(),
			}
			results = append(results, result)
		} else {
			nodeOutputs[nodeID] = output
			result := models.NodeExecutionResult{
				NodeID:   node.ID,
				NodeType: node.Type,
				Status:   "success",
				Data:     output,
			}
			results = append(results, result)
		}

		for _, neighborID := range graph.GetSuccessors(nodeID) {
			inDegree[neighborID]--
			if inDegree[neighborID] == 0 {
				readyQueue = append(readyQueue, neighborID)
			}
		}
	}

	allNodes = graph.GetAllNodes()
	if len(executed) != len(allNodes) {
		var unexecuted []string
		for nodeID := range allNodes {
			if !executed[nodeID] {
				unexecuted = append(unexecuted, nodeID)
			}
		}
		return nil, fmt.Errorf("some nodes were not executed: %v (possible cycle or invalid DAG)", unexecuted)
	}

	return results, nil
}
