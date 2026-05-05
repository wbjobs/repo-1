package api

import (
	"context"
	"encoding/json"
	"etl-pipeline/executor"
	"etl-pipeline/models"
	"etl-pipeline/store"
	"io"
	"net/http"
	"strings"
	"time"
)

type Handler struct {
	engine        *executor.Engine
	pipelineStore *store.PipelineStore
}

func NewHandler(pipelineStore *store.PipelineStore) *Handler {
	return &Handler{
		engine:        executor.NewEngine(),
		pipelineStore: pipelineStore,
	}
}

func (h *Handler) ExecutePipeline(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		DAG        models.DAG `json:"dag"`
		PipelineID string     `json:"pipeline_id"`
	}

	body, _ := io.ReadAll(r.Body)
	if err := json.Unmarshal(body, &req); err != nil {
		http.Error(w, "invalid request body: "+err.Error(), http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()

	startTime := time.Now()

	results, err := h.engine.Execute(ctx, &req.DAG)
	durationMs := time.Since(startTime).Milliseconds()

	if err != nil {
		response := models.ExecutionResponse{
			Success: false,
			Error:   err.Error(),
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(response)
		return
	}

	if req.PipelineID != "" && h.pipelineStore != nil {
		pipeline, getErr := h.pipelineStore.GetByID(req.PipelineID)
		if getErr == nil {
			var pipelineExec := models.NewPipelineExecution(pipeline, results, err, durationMs)
			h.pipelineStore.SaveExecution(pipelineExec)
		}
	}

	response := models.ExecutionResponse{
		Success: true,
		Results: results,
	}

	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	json.NewEncoder(w).Encode(response)
}

func (h *Handler) HealthCheck(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"status":  "ok",
		"service": "etl-pipeline",
	})
}

func (h *Handler) GetNodeTypes(w http.ResponseWriter, r *http.Request) {
	nodeTypes := []map[string]interface{}{
		{
			"type":        "read_csv",
			"label":       "读取 CSV",
			"description": "从 CSV 文件读取数据",
			"icon":        "📂",
			"category":    "source",
			"defaultData": map[string]interface{}{
				"limit": 10,
			},
		},
		{
			"type":        "filter",
			"label":       "过滤",
			"description": "根据条件过滤数据",
			"icon":        "🔍",
			"category":    "transform",
			"defaultData": map[string]interface{}{
				"field":    "",
				"operator": "equals",
				"value":    "",
			},
		},
		{
			"type":        "aggregate",
			"label":       "聚合",
			"description": "对数据进行聚合计算",
			"icon":        "📊",
			"category":    "transform",
			"defaultData": map[string]interface{}{
				"groupBy":   "",
				"aggField":  "",
				"aggFunc":   "count",
			},
		},
		{
			"type":        "transform",
			"label":       "转换",
			"description": "转换数据字段",
			"icon":        "🔄",
			"category":    "transform",
			"defaultData": map[string]interface{}{
				"transformType": "uppercase",
				"sourceField":   "",
				"targetField":   "",
			},
		},
		{
			"type":        "save_db",
			"label":       "保存数据库",
			"description": "将数据保存到数据库",
			"icon":        "💾",
			"category":    "sink",
			"defaultData": map[string]interface{}{
				"tableName": "etl_output",
			},
		},
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success":   true,
		"nodeTypes": nodeTypes,
	})
}

func (h *Handler) SavePipeline(w http.ResponseWriter, r *http.Request) {
	if h.pipelineStore == nil {
		http.Error(w, "pipeline store not available", http.StatusServiceUnavailable)
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		ID          string                 `json:"id"`
		Name        string                 `json:"name"`
		Description string                 `json:"description"`
		DAG         models.DAG             `json:"dag"`
		Tags        []string               `json:"tags"`
		CreatedBy   string                 `json:"created_by"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body: "+err.Error(), http.StatusBadRequest)
		return
	}

	if req.Name == "" {
		req.Name = "未命名管道"
	}

	var pipeline *models.PipelineVersion

	if req.ID != "" {
		existing, err := h.pipelineStore.GetByID(req.ID)
		if err == nil {
			pipeline = existing
			pipeline.DAG = req.DAG
			pipeline.UpdatedAt = time.Now()
			if req.Description != "" {
				pipeline.Description = req.Description
			}
			if len(req.Tags) > 0 {
				pipeline.Tags = req.Tags
			}
		}
	}

	if pipeline == nil {
		pipeline = models.NewPipelineVersion(req.Name, req.Description, req.DAG, req.CreatedBy)
		if req.ID != "" {
			pipeline.ID = req.ID
		}
		if len(req.Tags) > 0 {
			pipeline.Tags = req.Tags
		}
	}

	if err := h.pipelineStore.Save(pipeline); err != nil {
		http.Error(w, "failed to save pipeline: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success":  true,
		"pipeline": pipeline,
	})
}

func (h *Handler) GetPipeline(w http.ResponseWriter, r *http.Request) {
	if h.pipelineStore == nil {
		http.Error(w, "pipeline store not available", http.StatusServiceUnavailable)
		return
	}

	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	id := getIDFromPath(r.URL.Path, "/api/pipelines/")
	if id == "" {
		http.Error(w, "pipeline id required", http.StatusBadRequest)
		return
	}

	pipeline, err := h.pipelineStore.GetByID(id)
	if err != nil {
		http.Error(w, "pipeline not found: "+err.Error(), http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success":  true,
		"pipeline": pipeline,
	})
}

func (h *Handler) ListPipelines(w http.ResponseWriter, r *http.Request) {
	if h.pipelineStore == nil {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]interface{}{
			"success":  true,
			"pipelines": []interface{}{},
		})
		return
	}

	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	pipelines, err := h.pipelineStore.List()
	if err != nil {
		http.Error(w, "failed to list pipelines: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success":   true,
		"pipelines": pipelines,
	})
}

func (h *Handler) DeletePipeline(w http.ResponseWriter, r *http.Request) {
	if h.pipelineStore == nil {
		http.Error(w, "pipeline store not available", http.StatusServiceUnavailable)
		return
	}

	if r.Method != http.MethodDelete {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	id := getIDFromPath(r.URL.Path, "/api/pipelines/")
	if id == "" {
		http.Error(w, "pipeline id required", http.StatusBadRequest)
		return
	}

	if err := h.pipelineStore.Delete(id); err != nil {
		http.Error(w, "failed to delete pipeline: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"message": "pipeline deleted",
	})
}

func (h *Handler) CopyPipeline(w http.ResponseWriter, r *http.Request) {
	if h.pipelineStore == nil {
		http.Error(w, "pipeline store not available", http.StatusServiceUnavailable)
		return
	}

	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	path := r.URL.Path
	base := "/api/pipelines/"
	suffix := "/copy"

	if !strings.HasSuffix(path, suffix) {
		http.Error(w, "invalid path", http.StatusBadRequest)
		return
	}

	id := strings.TrimSuffix(strings.TrimPrefix(path, base), suffix)
	if id == "" {
		http.Error(w, "pipeline id required", http.StatusBadRequest)
		return
	}

	var req struct {
		NewName string `json:"new_name"`
	}

	json.NewDecoder(r.Body).Decode(&req)
	if req.NewName == "" {
		req.NewName = "管道副本"
	}

	newPipeline, err := h.pipelineStore.Copy(id, req.NewName)
	if err != nil {
		http.Error(w, "failed to copy pipeline: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success":  true,
		"pipeline": newPipeline,
	})
}

func (h *Handler) ListExecutions(w http.ResponseWriter, r *http.Request) {
	if h.pipelineStore == nil {
		http.Error(w, "pipeline store not available", http.StatusServiceUnavailable)
		return
	}

	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	id := getIDFromPath(r.URL.Path, "/api/pipelines/")
	if id == "" {
		http.Error(w, "pipeline id required", http.StatusBadRequest)
		return
	}

	executions, err := h.pipelineStore.ListExecutions(id, 20)
	if err != nil {
		http.Error(w, "failed to list executions: "+err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success":    true,
		"executions": executions,
	})
}

func (h *Handler) ComparePipelines(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		PipelineAID     string                     `json:"pipeline_a_id"`
		PipelineBID     string                     `json:"pipeline_b_id"`
		DAG_A            models.DAG                 `json:"dag_a"`
		DAG_B            models.DAG                 `json:"dag_b"`
		ExecutionResultsA []models.NodeExecutionResult `json:"execution_results_a,omitempty"`
		ExecutionResultsB []models.NodeExecutionResult `json:"execution_results_b,omitempty"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "invalid request body: "+err.Error(), http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()

	var pipelineA *models.PipelineVersion
	var pipelineB *models.PipelineVersion
	var resultsA []models.NodeExecutionResult
	var resultsB []models.NodeExecutionResult

	if h.pipelineStore != nil {
		if req.PipelineAID != "" {
			p, err := h.pipelineStore.GetByID(req.PipelineAID)
			if err == nil {
				pipelineA = p
				req.DAG_A = p.DAG
			}
		}
		if req.PipelineBID != "" {
			p, err := h.pipelineStore.GetByID(req.PipelineBID)
			if err == nil {
				pipelineB = p
				req.DAG_B = p.DAG
			}
		}
	}

	if len(req.ExecutionResultsA) > 0 && len(req.ExecutionResultsB) > 0 {
		resultsA = req.ExecutionResultsA
		resultsB = req.ExecutionResultsB
	} else {
		var errA, errB error

		if len(req.DAG_A.Nodes) > 0 {
			resultsA, errA = h.engine.Execute(ctx, &req.DAG_A)
		}
		if len(req.DAG_B.Nodes) > 0 {
			resultsB, errB = h.engine.Execute(ctx, &req.DAG_B)
		}

		if errA != nil || errB != nil {
			errMsg := ""
			if errA != nil {
				errMsg += "Pipeline A: " + errA.Error()
			}
			if errB != nil {
				if errMsg != "" {
					errMsg += "; "
				}
				errMsg += "Pipeline B: " + errB.Error()
			}
			http.Error(w, "execution failed: "+errMsg, http.StatusInternalServerError)
			return
		}
	}

	if pipelineA == nil {
		pipelineA = &models.PipelineVersion{
			ID:   req.PipelineAID,
			Name: "管道 A",
			DAG:  req.DAG_A,
		}
	}
	if pipelineB == nil {
		pipelineB = &models.PipelineVersion{
			ID:   req.PipelineBID,
			Name: "管道 B",
			DAG:  req.DAG_B,
		}
	}

	diff := executor.ComparePipelines(pipelineA, resultsA, pipelineB, resultsB)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success": true,
		"diff":    diff,
		"results_a": resultsA,
		"results_b": resultsB,
	})
}

func getIDFromPath(path, prefix string) string {
	id := strings.TrimPrefix(path, prefix)
	if idx := strings.Index(id, "/"); idx > 0 {
		id = id[:idx]
	}
	return id
}
