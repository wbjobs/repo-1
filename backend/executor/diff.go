package executor

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"etl-pipeline/models"
	"fmt"
	"reflect"
	"time"
)

func ComparePipelines(
	pipelineA *models.PipelineVersion,
	resultsA []models.NodeExecutionResult,
	pipelineB *models.PipelineVersion,
	resultsB []models.NodeExecutionResult,
) *models.PipelineDiff {
	diff := &models.PipelineDiff{
		PipelineAID:   pipelineA.ID,
		PipelineAName: pipelineA.Name,
		PipelineBID:   pipelineB.ID,
		PipelineBName: pipelineB.Name,
		NodeDiffs:     []models.NodeDiff{},
		DataDiffs:     make(map[string]models.DataDiff),
		ComparedAt:    time.Now(),
	}

	nodeMapA := make(map[string]*models.Node)
	for i := range pipelineA.DAG.Nodes {
		node := &pipelineA.DAG.Nodes[i]
		nodeMapA[node.ID] = node
	}

	nodeMapB := make(map[string]*models.Node)
	for i := range pipelineB.DAG.Nodes {
		node := &pipelineB.DAG.Nodes[i]
		nodeMapB[node.ID] = node
	}

	resultMapA := make(map[string]*models.NodeExecutionResult)
	for i := range resultsA {
		result := &resultsA[i]
		resultMapA[result.NodeID] = result
	}

	resultMapB := make(map[string]*models.NodeExecutionResult)
	for i := range resultsB {
		result := &resultsB[i]
		resultMapB[result.NodeID] = result
	}

	allNodeIDs := make(map[string]bool)
	for id := range nodeMapA {
		allNodeIDs[id] = true
	}
	for id := range nodeMapB {
		allNodeIDs[id] = true
	}

	for nodeID := range allNodeIDs {
		inA := nodeMapA[nodeID] != nil
		inB := nodeMapB[nodeID] != nil

		nodeDiff := models.NodeDiff{
			NodeID:  nodeID,
			InA:     inA,
			InB:     inB,
			Changed: false,
		}

		if inA && inB {
			nodeA := nodeMapA[nodeID]
			nodeB := nodeMapB[nodeID]

			nodeDiff.NodeType = string(nodeA.Type)
			nodeDiff.NodeLabel = nodeA.Label
			nodeDiff.Status = "modified"

			configDiff := compareNodeConfig(nodeA.Data, nodeB.Data)
			if configDiff != nil {
				nodeDiff.Changed = true
				nodeDiff.ChangeType = "config"
				nodeDiff.ConfigDiff = &configDiff
			} else if nodeA.Type != nodeB.Type {
				nodeDiff.Changed = true
				nodeDiff.ChangeType = "type"
			}

			resultA, hasResultA := resultMapA[nodeID]
			resultB, hasResultB := resultMapB[nodeID]

			if hasResultA && hasResultB {
				dataDiff := compareNodeData(nodeID, nodeA.Label, resultA.Data, resultB.Data)
				diff.DataDiffs[nodeID] = dataDiff

				if len(dataDiff.Added) > 0 || len(dataDiff.Removed) > 0 || len(dataDiff.Modified) > 0 {
					nodeDiff.Changed = true
					if nodeDiff.ChangeType == "" {
						nodeDiff.ChangeType = "data"
					}
				}
			}

		} else if inA {
			nodeA := nodeMapA[nodeID]
			nodeDiff.NodeType = string(nodeA.Type)
			nodeDiff.NodeLabel = nodeA.Label
			nodeDiff.Status = "removed"
			nodeDiff.Changed = true
			nodeDiff.ChangeType = "removed"
		} else {
			nodeB := nodeMapB[nodeID]
			nodeDiff.NodeType = string(nodeB.Type)
			nodeDiff.NodeLabel = nodeB.Label
			nodeDiff.Status = "added"
			nodeDiff.Changed = true
			nodeDiff.ChangeType = "added"
		}

		diff.NodeDiffs = append(diff.NodeDiffs, nodeDiff)
	}

	return diff
}

func compareNodeConfig(configA, configB map[string]interface{}) map[string]interface{} {
	if reflect.DeepEqual(configA, configB) {
		return nil
	}

	diff := make(map[string]interface{})
	allKeys := make(map[string]bool)

	for k := range configA {
		allKeys[k] = true
	}
	for k := range configB {
		allKeys[k] = true
	}

	for k := range allKeys {
		valA, inA := configA[k]
		valB, inB := configB[k]

		if !inA {
			diff[k] = map[string]interface{}{
				"old": nil,
				"new": valB,
			}
		} else if !inB {
			diff[k] = map[string]interface{}{
				"old": valA,
				"new": nil,
			}
		} else if !reflect.DeepEqual(valA, valB) {
			diff[k] = map[string]interface{}{
				"old": valA,
				"new": valB,
			}
		}
	}

	if len(diff) == 0 {
		return nil
	}
	return diff
}

func compareNodeData(nodeID, nodeLabel string, dataA, dataB []models.DataRow) models.DataDiff {
	diff := models.DataDiff{
		NodeID:    nodeID,
		NodeLabel: nodeLabel,
		CountA:    len(dataA),
		CountB:    len(dataB),
		Added:     []models.DataRow{},
		Removed:   []models.DataRow{},
		Modified:  []models.ModifiedRow{},
		Unchanged: []models.DataRow{},
	}

	hashMapA := make(map[string]models.DataRow)
	hashMapB := make(map[string]models.DataRow)

	for _, row := range dataA {
		hash := hashRow(row)
		hashMapA[hash] = row
	}

	for _, row := range dataB {
		hash := hashRow(row)
		hashMapB[hash] = row
	}

	primaryKey := detectPrimaryKey(dataA, dataB)

	if primaryKey != "" {
		rowMapA := make(map[interface{}]models.DataRow)
		rowMapB := make(map[interface{}]models.DataRow)

		for _, row := range dataA {
			if key, exists := row[primaryKey]; exists {
				rowMapA[key] = row
			}
		}
		for _, row := range dataB {
			if key, exists := row[primaryKey]; exists {
				rowMapB[key] = row
			}
		}

		allKeys := make(map[interface{}]bool)
		for k := range rowMapA {
			allKeys[k] = true
		}
		for k := range rowMapB {
			allKeys[k] = true
		}

		for key := range allKeys {
			rowA, inA := rowMapA[key]
			rowB, inB := rowMapB[key]

			if inA && inB {
				fieldDiffs := compareRowFields(rowA, rowB)
				if len(fieldDiffs) > 0 {
					diff.Modified = append(diff.Modified, models.ModifiedRow{
						RowA:   rowA,
						RowB:   rowB,
						Fields: fieldDiffs,
					})
				} else {
					diff.Unchanged = append(diff.Unchanged, rowA)
				}
			} else if inA {
				diff.Removed = append(diff.Removed, rowA)
			} else {
				diff.Added = append(diff.Added, rowB)
			}
		}
	} else {
		for hash, row := range hashMapA {
			if _, exists := hashMapB[hash]; !exists {
				diff.Removed = append(diff.Removed, row)
			} else {
				diff.Unchanged = append(diff.Unchanged, row)
			}
		}

		for hash, row := range hashMapB {
			if _, exists := hashMapA[hash]; !exists {
				diff.Added = append(diff.Added, row)
			}
		}
	}

	return diff
}

func hashRow(row models.DataRow) string {
	data, _ := json.Marshal(row)
	hash := sha256.Sum256(data)
	return hex.EncodeToString(hash[:])
}

func detectPrimaryKey(dataA, dataB []models.DataRow) string {
	var allData []models.DataRow
	allData = append(allData, dataA...)
	allData = append(allData, dataB...)

	if len(allData) == 0 {
		return ""
	}

	candidates := []string{"id", "ID", "key", "name", "product"}

	for _, candidate := range candidates {
		seen := make(map[interface{}]bool)
		hasCandidate := true
		isUnique := true

		for _, row := range allData {
			if _, exists := row[candidate]; !exists {
				hasCandidate = false
				break
			}
			val := row[candidate]
			if seen[val] {
				isUnique = false
			}
			seen[val] = true
		}

		if hasCandidate && isUnique {
			return candidate
		}
	}

	return ""
}

func compareRowFields(rowA, rowB models.DataRow) map[string]models.FieldDiff {
	diffs := make(map[string]models.FieldDiff)
	allFields := make(map[string]bool)

	for k := range rowA {
		allFields[k] = true
	}
	for k := range rowB {
		allFields[k] = true
	}

	for field := range allFields {
		valA, inA := rowA[field]
		valB, inB := rowB[field]

		if !inA || !inB || !reflect.DeepEqual(valA, valB) {
			diffs[field] = models.FieldDiff{
				OldValue: valA,
				NewValue: valB,
			}
		}
	}

	return diffs
}

func FindCommonKey(rowsA, rowsB []models.DataRow) string {
	if len(rowsA) == 0 || len(rowsB) == 0 {
		return ""
	}

	fieldsA := make(map[string]bool)
	for k := range rowsA[0] {
		fieldsA[k] = true
	}

	for field := range rowsB[0] {
		if fieldsA[field] {
			unique := true
			seen := make(map[interface{}]bool)

			for _, row := range rowsA {
				val := row[field]
				if seen[val] {
					unique = false
					break
				}
				seen[val] = true
			}

			if unique {
				return field
			}
		}
	}

	return ""
}

func formatDiffValue(val interface{}) string {
	if val == nil {
		return "(null)"
	}
	return fmt.Sprintf("%v", val)
}
