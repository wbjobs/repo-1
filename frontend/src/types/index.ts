export interface NodeTypeInfo {
  type: string;
  label: string;
  description: string;
  icon: string;
  category: 'source' | 'transform' | 'sink';
  defaultData: Record<string, unknown>;
}

export interface DataRow {
  [key: string]: unknown;
}

export interface NodeExecutionResult {
  node_id: string;
  node_type: string;
  status: string;
  data: DataRow[];
  error?: string;
}

export interface ExecutionResponse {
  success: boolean;
  results: NodeExecutionResult[];
  error?: string;
}

export interface Node {
  id: string;
  type: string;
  label: string;
  position?: { x: number; y: number };
  data: Record<string, unknown>;
}

export interface Edge {
  id: string;
  source: string;
  target: string;
}

export interface DAG {
  nodes: Node[];
  edges: Edge[];
}

export interface PipelineVersion {
  id: string;
  name: string;
  description: string;
  version: number;
  tags: string[];
  dag: DAG;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface PipelineExecution {
  id: string;
  pipeline_id: string;
  pipeline_name: string;
  pipeline_version: number;
  dag: DAG;
  results: NodeExecutionResult[];
  status: string;
  error?: string;
  executed_at: string;
  duration_ms: number;
}

export interface FieldDiff {
  old_value: unknown;
  new_value: unknown;
}

export interface ModifiedRow {
  row_a: DataRow;
  row_b: DataRow;
  fields: Record<string, FieldDiff>;
}

export interface DataDiff {
  node_id: string;
  node_label: string;
  count_a: number;
  count_b: number;
  added: DataRow[];
  removed: DataRow[];
  modified: ModifiedRow[];
  unchanged: DataRow[];
}

export interface NodeDiff {
  node_id: string;
  node_type: string;
  node_label: string;
  status: string;
  changed: boolean;
  change_type?: string;
  in_a: boolean;
  in_b: boolean;
  config_diff?: Record<string, { old: unknown; new: unknown }>;
}

export interface PipelineDiff {
  pipeline_a_id: string;
  pipeline_a_name: string;
  pipeline_b_id: string;
  pipeline_b_name: string;
  node_diffs: NodeDiff[];
  data_diffs: Record<string, DataDiff>;
  compared_at: string;
}

export interface CompareResponse {
  success: boolean;
  diff: PipelineDiff;
  results_a: NodeExecutionResult[];
  results_b: NodeExecutionResult[];
}
