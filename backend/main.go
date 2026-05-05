package main

import (
	"etl-pipeline/api"
	"etl-pipeline/store"
	"log"
	"net/http"
	"os"
	"strings"

	"github.com/rs/cors"
)

func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

func main() {
	redisAddr := getEnv("REDIS_ADDR", "localhost:6379")
	redisPassword := getEnv("REDIS_PASSWORD", "")

	var pipelineStore *store.PipelineStore
	redisStore, err := store.NewRedisStore(redisAddr, redisPassword, 0)
	if err != nil {
		log.Printf("Warning: Redis connection failed (%v), pipeline versioning will be disabled", err)
	} else {
		pipelineStore = store.NewPipelineStore(redisStore)
		log.Println("Redis connected successfully for pipeline versioning")
	}

	handler := api.NewHandler(pipelineStore)

	mux := http.NewServeMux()

	mux.HandleFunc("/health", handler.HealthCheck)

	mux.HandleFunc("/api/node-types", handler.GetNodeTypes)
	mux.HandleFunc("/api/execute", handler.ExecutePipeline)

	mux.HandleFunc("/api/pipelines", func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet:
			handler.ListPipelines(w, r)
		case http.MethodPost:
			handler.SavePipeline(w, r)
		case http.MethodOptions:
			w.WriteHeader(http.StatusOK)
		default:
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		}
	})

	mux.HandleFunc("/api/pipelines/", func(w http.ResponseWriter, r *http.Request) {
		path := r.URL.Path

		if strings.HasSuffix(path, "/copy") {
			if r.Method == http.MethodPost {
				handler.CopyPipeline(w, r)
			} else {
				http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			}
			return
		}

		if strings.Contains(path, "/executions") {
			if r.Method == http.MethodGet {
				handler.ListExecutions(w, r)
			} else {
				http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			}
			return
		}

		switch r.Method {
		case http.MethodGet:
			handler.GetPipeline(w, r)
		case http.MethodDelete:
			handler.DeletePipeline(w, r)
		case http.MethodOptions:
			w.WriteHeader(http.StatusOK)
		default:
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		}
	})

	mux.HandleFunc("/api/compare", handler.ComparePipelines)

	corsHandler := cors.New(cors.Options{
		AllowedOrigins:   []string{"*"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Content-Type", "Authorization"},
		ExposedHeaders:   []string{"Content-Length"},
		AllowCredentials: true,
	}).Handler(mux)

	log.Println("ETL Pipeline Server starting on port 8080...")
	log.Println("Health check: http://localhost:8080/health")
	log.Println("API Endpoints:")
	log.Println("  GET  /api/node-types           - Get available node types")
	log.Println("  POST /api/execute              - Execute a DAG pipeline")
	log.Println("  GET  /api/pipelines            - List all saved pipelines")
	log.Println("  POST /api/pipelines            - Save or update a pipeline")
	log.Println("  GET  /api/pipelines/:id        - Get a specific pipeline")
	log.Println("  DELETE /api/pipelines/:id      - Delete a pipeline")
	log.Println("  POST /api/pipelines/:id/copy   - Copy a pipeline")
	log.Println("  GET  /api/pipelines/:id/executions - List execution history")
	log.Println("  POST /api/compare              - Compare two pipelines")

	if err := http.ListenAndServe(":8080", corsHandler); err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}
