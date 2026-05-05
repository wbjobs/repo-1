import {
  DAG,
  PipelineVersion,
  PipelineDiff,
  NodeExecutionResult,
  ExecutionResponse,
  CompareResponse,
} from '../types';

const API_BASE = 'http://localhost:8080';

export const api = {
  async executePipeline(dag: DAG, pipelineId?: string): Promise<ExecutionResponse> {
    const response = await fetch(`${API_BASE}/api/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        dag,
        pipeline_id: pipelineId,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  },

  async savePipeline(params: {
    id?: string;
    name: string;
    description?: string;
    dag: DAG;
    tags?: string[];
  }): Promise<PipelineVersion> {
    const response = await fetch(`${API_BASE}/api/pipelines`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: params.id,
        name: params.name,
        description: params.description || '',
        dag: params.dag,
        tags: params.tags || [],
        created_by: 'user',
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to save pipeline: ${response.statusText}`);
    }

    const data = await response.json();
    return data.pipeline;
  },

  async getPipeline(id: string): Promise<PipelineVersion> {
    const response = await fetch(`${API_BASE}/api/pipelines/${id}`);
    if (!response.ok) {
      throw new Error(`Failed to get pipeline: ${response.statusText}`);
    }
    const data = await response.json();
    return data.pipeline;
  },

  async listPipelines(): Promise<PipelineVersion[]> {
    const response = await fetch(`${API_BASE}/api/pipelines`);
    if (!response.ok) {
      return [];
    }
    const data = await response.json();
    return data.pipelines || [];
  },

  async deletePipeline(id: string): Promise<void> {
    const response = await fetch(`${API_BASE}/api/pipelines/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      throw new Error(`Failed to delete pipeline: ${response.statusText}`);
    }
  },

  async copyPipeline(id: string, newName: string): Promise<PipelineVersion> {
    const response = await fetch(`${API_BASE}/api/pipelines/${id}/copy`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ new_name: newName }),
    });
    if (!response.ok) {
      throw new Error(`Failed to copy pipeline: ${response.statusText}`);
    }
    const data = await response.json();
    return data.pipeline;
  },

  async comparePipelines(params: {
    pipelineAId?: string;
    pipelineBId?: string;
    dagA?: DAG;
    dagB?: DAG;
    resultsA?: NodeExecutionResult[];
    resultsB?: NodeExecutionResult[];
  }): Promise<CompareResponse> {
    const response = await fetch(`${API_BASE}/api/compare`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        pipeline_a_id: params.pipelineAId,
        pipeline_b_id: params.pipelineBId,
        dag_a: params.dagA,
        dag_b: params.dagB,
        execution_results_a: params.resultsA,
        execution_results_b: params.resultsB,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  },
};
