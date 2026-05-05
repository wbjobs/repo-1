package store

import (
	"encoding/json"
	"etl-pipeline/models"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/go-redis/redis/v8"
)

const (
	PipelinePrefix  = "etl:pipeline"
	ExecutionPrefix = "etl:execution"
	PipelineIDsKey  = "etl:pipelines:ids"
)

type PipelineStore struct {
	store *RedisStore
}

func NewPipelineStore(store *RedisStore) *PipelineStore {
	return &PipelineStore{store: store}
}

func (s *PipelineStore) Save(pipeline *models.PipelineVersion) error {
	existing, err := s.GetByID(pipeline.ID)
	if err == nil && existing != nil {
		pipeline.Version = existing.Version + 1
		pipeline.UpdatedAt = time.Now()
	} else {
		pipeline.Version = 1
	}

	key := generateKey(PipelinePrefix, pipeline.ID)
	if err := s.store.Set(key, pipeline, 0); err != nil {
		return err
	}

	return s.addPipelineID(pipeline.ID)
}

func (s *PipelineStore) GetByID(id string) (*models.PipelineVersion, error) {
	key := generateKey(PipelinePrefix, id)
	var pipeline models.PipelineVersion
	err := s.store.Get(key, &pipeline)
	if err != nil {
		return nil, err
	}
	return &pipeline, nil
}

func (s *PipelineStore) Delete(id string) error {
	key := generateKey(PipelinePrefix, id)
	if err := s.store.Del(key); err != nil {
		return err
	}
	return s.removePipelineID(id)
}

func (s *PipelineStore) List() ([]*models.PipelineVersion, error) {
	ids, err := s.getPipelineIDs()
	if err != nil {
		return nil, err
	}

	var pipelines []*models.PipelineVersion
	for _, id := range ids {
		pipeline, err := s.GetByID(id)
		if err == nil {
			pipelines = append(pipelines, pipeline)
		}
	}

	sort.Slice(pipelines, func(i, j int) bool {
		return pipelines[i].UpdatedAt.After(pipelines[j].UpdatedAt)
	})

	return pipelines, nil
}

func (s *PipelineStore) Copy(id string, newName string) (*models.PipelineVersion, error) {
	original, err := s.GetByID(id)
	if err != nil {
		return nil, err
	}

	dagJSON, _ := json.Marshal(original.DAG)
	var dagCopy models.DAG
	json.Unmarshal(dagJSON, &dagCopy)

	metaJSON, _ := json.Marshal(original.Metadata)
	var metaCopy map[string]interface{}
	json.Unmarshal(metaJSON, &metaCopy)
	if metaCopy == nil {
		metaCopy = make(map[string]interface{})
	}

	newPipeline := &models.PipelineVersion{
		ID:          models.GenerateID(),
		Name:        newName,
		Description: original.Description + " (副本)",
		Version:     1,
		Tags:        append([]string{}, original.Tags...),
		DAG:         dagCopy,
		Metadata:    metaCopy,
		CreatedAt:   time.Now(),
		UpdatedAt:   time.Now(),
		CreatedBy:   original.CreatedBy,
	}

	if err := s.Save(newPipeline); err != nil {
		return nil, err
	}

	return newPipeline, nil
}

func (s *PipelineStore) SaveExecution(exec *models.PipelineExecution) error {
	key := generateKey(ExecutionPrefix, exec.ID)
	if err := s.store.Set(key, exec, 0); err != nil {
		return err
	}

	listKey := generateKey(ExecutionPrefix, "list:"+exec.PipelineID)
	client := s.store.Client()
	return client.LPush(ctx, listKey, exec.ID).Err()
}

func (s *PipelineStore) GetExecution(id string) (*models.PipelineExecution, error) {
	key := generateKey(ExecutionPrefix, id)
	var exec models.PipelineExecution
	err := s.store.Get(key, &exec)
	if err != nil {
		return nil, err
	}
	return &exec, nil
}

func (s *PipelineStore) ListExecutions(pipelineID string, limit int) ([]*models.PipelineExecution, error) {
	listKey := generateKey(ExecutionPrefix, "list:"+pipelineID)
	client := s.store.Client()

	if limit <= 0 {
		limit = 10
	}

	ids, err := client.LRange(ctx, listKey, 0, int64(limit-1)).Result()
	if err != nil {
		return nil, err
	}

	var executions []*models.PipelineExecution
	for _, id := range ids {
		exec, err := s.GetExecution(id)
		if err == nil {
			executions = append(executions, exec)
		}
	}

	return executions, nil
}

func (s *PipelineStore) addPipelineID(id string) error {
	client := s.store.Client()
	exists, err := client.SIsMember(ctx, PipelineIDsKey, id).Result()
	if err != nil {
		return err
	}
	if !exists {
		return client.SAdd(ctx, PipelineIDsKey, id).Err()
	}
	return nil
}

func (s *PipelineStore) removePipelineID(id string) error {
	client := s.store.Client()
	return client.SRem(ctx, PipelineIDsKey, id).Err()
}

func (s *PipelineStore) getPipelineIDs() ([]string, error) {
	client := s.store.Client()
	return client.SMembers(ctx, PipelineIDsKey).Result()
}

func generateKey(prefix, id string) string {
	if id == "" {
		return prefix
	}
	return fmt.Sprintf("%s:%s", prefix, id)
}

func getIDFromKey(key, prefix string) string {
	return strings.TrimPrefix(key, prefix+":")
}

var _ = redis.NewClient
