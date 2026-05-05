package models

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"time"
)

type PipelineVersion struct {
	ID          string                 `json:"id"`
	Name        string                 `json:"name"`
	Description string                 `json:"description"`
	Version     int                    `json:"version"`
	Tags        []string               `json:"tags"`
	DAG         DAG                    `json:"dag"`
	Metadata    map[string]interface{} `json:"metadata"`
	CreatedAt   time.Time              `json:"created_at"`
	UpdatedAt   time.Time              `json:"updated_at"`
	CreatedBy   string                 `json:"created_by"`
}

type PipelineExecution struct {
	ID             string                  `json:"id"`
	PipelineID     string                  `json:"pipeline_id"`
	PipelineName   string                  `json:"pipeline_name"`
	PipelineVersion int                     `json:"pipeline_version"`
	DAG            DAG                     `json:"dag"`
	Results        []NodeExecutionResult   `json:"results"`
	Status         string                  `json:"status"`
	Error          string                  `json:"error,omitempty"`
	ExecutedAt     time.Time               `json:"executed_at"`
	DurationMs     int64                   `json:"duration_ms"`
}

type PipelineDiff struct {
	PipelineAID     string            `json:"pipeline_a_id"`
	PipelineAName   string            `json:"pipeline_a_name"`
	PipelineBID     string            `json:"pipeline_b_id"`
	PipelineBName   string            `json:"pipeline_b_name"`
	NodeDiffs       []NodeDiff        `json:"node_diffs"`
	DataDiffs       map[string]DataDiff `json:"data_diffs"`
	ComparedAt      time.Time         `json:"compared_at"`
}

type NodeDiff struct {
	NodeID       string `json:"node_id"`
	NodeType     string `json:"node_type"`
	NodeLabel    string `json:"node_label"`
	Status       string `json:"status"`
	Changed      bool   `json:"changed"`
	ChangeType   string `json:"change_type,omitempty"`
	InA          bool   `json:"in_a"`
	InB          bool   `json:"in_b"`
	ConfigDiff   *map[string]interface{} `json:"config_diff,omitempty"`
}

type DataDiff struct {
	NodeID       string `json:"node_id"`
	NodeLabel    string `json:"node_label"`
	CountA       int    `json:"count_a"`
	CountB       int    `json:"count_b"`
	Added        []DataRow `json:"added"`
	Removed      []DataRow `json:"removed"`
	Modified     []ModifiedRow `json:"modified"`
	Unchanged    []DataRow `json:"unchanged"`
}

type ModifiedRow struct {
	RowA   DataRow            `json:"row_a"`
	RowB   DataRow            `json:"row_b"`
	Fields map[string]FieldDiff `json:"fields"`
}

type FieldDiff struct {
	OldValue interface{} `json:"old_value"`
	NewValue interface{} `json:"new_value"`
}

func GenerateID() string {
	timestamp := time.Now().UnixNano()
	hash := sha256.Sum256([]byte(fmt.Sprintf("%d", timestamp)))
	return hex.EncodeToString(hash[:])[:12]
}

func (p *PipelineVersion) Hash() string {
	data, _ := json.Marshal(p.DAG)
	hash := sha256.Sum256(data)
	return hex.EncodeToString(hash[:])
}

func NewPipelineVersion(name, description string, dag DAG, createdBy string) *PipelineVersion {
	now := time.Now()
	return &PipelineVersion{
		ID:          GenerateID(),
		Name:        name,
		Description: description,
		Version:     1,
		Tags:        []string{},
		DAG:         dag,
		Metadata:    make(map[string]interface{}),
		CreatedAt:   now,
		UpdatedAt:   now,
		CreatedBy:   createdBy,
	}
}

func NewPipelineExecution(pipeline *PipelineVersion, results []NodeExecutionResult, err error, durationMs int64) *PipelineExecution {
	exec := &PipelineExecution{
		ID:             GenerateID(),
		PipelineID:     pipeline.ID,
		PipelineName:   pipeline.Name,
		PipelineVersion: pipeline.Version,
		DAG:            pipeline.DAG,
		Results:        results,
		Status:         "success",
		ExecutedAt:     time.Now(),
		DurationMs:     durationMs,
	}
	if err != nil {
		exec.Status = "failed"
		exec.Error = err.Error()
	}
	return exec
}
