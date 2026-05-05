package models

type NodeType string

const (
	NodeTypeReadCSV    NodeType = "read_csv"
	NodeTypeFilter     NodeType = "filter"
	NodeTypeAggregate  NodeType = "aggregate"
	NodeTypeTransform  NodeType = "transform"
	NodeTypeSaveDB     NodeType = "save_db"
)

type Node struct {
	ID       string                 `json:"id"`
	Type     NodeType               `json:"type"`
	Label    string                 `json:"label"`
	Position map[string]interface{} `json:"position,omitempty"`
	Data     map[string]interface{} `json:"data"`
}

type Edge struct {
	ID     string `json:"id"`
	Source string `json:"source"`
	Target string `json:"target"`
}

type DAG struct {
	Nodes []Node `json:"nodes"`
	Edges []Edge `json:"edges"`
}

type DataRow map[string]interface{}

type NodeExecutionResult struct {
	NodeID   string      `json:"node_id"`
	NodeType NodeType    `json:"node_type"`
	Status   string      `json:"status"`
	Data     []DataRow   `json:"data"`
	Error    string      `json:"error,omitempty"`
}

type ExecutionResponse struct {
	Success bool                  `json:"success"`
	Results []NodeExecutionResult `json:"results"`
	Error   string                `json:"error,omitempty"`
}
