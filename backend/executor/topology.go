package executor

import (
	"etl-pipeline/models"
	"fmt"
)

type Graph struct {
	nodes map[string]*models.Node
	adj   map[string][]string
	inDeg map[string]int
}

func NewGraph(dag *models.DAG) *Graph {
	g := &Graph{
		nodes: make(map[string]*models.Node),
		adj:   make(map[string][]string),
		inDeg: make(map[string]int),
	}

	for i := range dag.Nodes {
		node := &dag.Nodes[i]
		g.nodes[node.ID] = node
		g.adj[node.ID] = []string{}
		g.inDeg[node.ID] = 0
	}

	for _, edge := range dag.Edges {
		g.adj[edge.Source] = append(g.adj[edge.Source], edge.Target)
		g.inDeg[edge.Target]++
	}

	return g
}

func (g *Graph) TopologicalSort() ([]string, error) {
	var queue []string
	var result []string

	inDegCopy := make(map[string]int)
	for k, v := range g.inDeg {
		inDegCopy[k] = v
	}

	for id, deg := range inDegCopy {
		if deg == 0 {
			queue = append(queue, id)
		}
	}

	for len(queue) > 0 {
		u := queue[0]
		queue = queue[1:]
		result = append(result, u)

		for _, v := range g.adj[u] {
			inDegCopy[v]--
			if inDegCopy[v] == 0 {
				queue = append(queue, v)
			}
		}
	}

	if len(result) != len(g.nodes) {
		return nil, fmt.Errorf("DAG contains cycle, cannot perform topological sort")
	}

	return result, nil
}

func (g *Graph) GetNode(id string) *models.Node {
	return g.nodes[id]
}

func (g *Graph) GetPredecessors(nodeID string) []string {
	var preds []string
	for source, targets := range g.adj {
		for _, target := range targets {
			if target == nodeID {
				preds = append(preds, source)
			}
		}
	}
	return preds
}

func (g *Graph) GetSuccessors(nodeID string) []string {
	return g.adj[nodeID]
}

func (g *Graph) GetInDegree(nodeID string) int {
	return g.inDeg[nodeID]
}

func (g *Graph) GetAllNodes() map[string]*models.Node {
	return g.nodes
}
