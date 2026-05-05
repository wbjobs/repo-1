import React, { useState, useCallback, useRef, useEffect } from 'react';
import ReactFlow, {
  ReactFlowProvider,
  addEdge,
  useNodesState,
  useEdgesState,
  Controls,
  Background,
  MiniMap,
  Connection,
  Edge,
  Node,
  BackgroundVariant,
} from 'reactflow';
import 'reactflow/dist/style.css';

import { nodeTypes } from './components/CustomNodes';
import NodePanel from './components/NodePanel';
import PropertyPanel from './components/PropertyPanel';
import ResultPanel from './components/ResultPanel';
import SavePipelineModal from './components/SavePipelineModal';
import LoadPipelineModal from './components/LoadPipelineModal';
import CompareModal from './components/CompareModal';
import { NodeTypeInfo, NodeExecutionResult, PipelineVersion, DAG } from './types';
import { api } from './services/api';

let nodeIdCounter = 0;

const getNodeId = () => `node_${++nodeIdCounter}`;

interface FlowData {
  nodes: Node[];
  edges: Edge[];
}

const FlowCanvas: React.FC = () => {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [reactFlowInstance, setReactFlowInstance] = useState<ReturnType<typeof ReactFlow> | null>(null);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionError, setExecutionError] = useState<string | null>(null);
  const [executionResults, setExecutionResults] = useState<NodeExecutionResult[]>([]);
  const [showResults, setShowResults] = useState(false);

  const [currentPipeline, setCurrentPipeline] = useState<PipelineVersion | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showLoadModal, setShowLoadModal] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true, type: 'smoothstep' }, eds)),
    [setEdges]
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const nodeTypeData = event.dataTransfer.getData('application/reactflow');
      if (!nodeTypeData) return;

      const nodeType: NodeTypeInfo = JSON.parse(nodeTypeData);
      const position = reactFlowInstance?.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      }) || { x: 0, y: 0 };

      const newNode: Node = {
        id: getNodeId(),
        type: nodeType.type,
        position,
        data: {
          label: nodeType.label,
          type: nodeType.type,
          icon: nodeType.icon,
          description: nodeType.description,
          config: { ...nodeType.defaultData },
        },
      };

      setNodes((nds) => nds.concat(newNode));
    },
    [reactFlowInstance, setNodes]
  );

  const onDragStart = (event: React.DragEvent, nodeType: NodeTypeInfo) => {
    event.dataTransfer.setData('application/reactflow', JSON.stringify(nodeType));
    event.dataTransfer.effectAllowed = 'move';
  };

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);

  const onUpdateNode = useCallback((id: string, data: Record<string, unknown>) => {
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === id) {
          return { ...node, data: { ...node.data, ...data } };
        }
        return node;
      })
    );

    setSelectedNode((prev) => {
      if (prev && prev.id === id) {
        return { ...prev, data: { ...prev.data, ...data } };
      }
      return prev;
    });
  }, [setNodes]);

  const prepareDAG = useCallback((): DAG => {
    const nodesData = nodes.map((node) => ({
      id: node.id,
      type: node.data.type as string,
      label: node.data.label as string,
      position: node.position,
      data: (node.data.config as Record<string, unknown>) || {},
    }));

    const edgesData = edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
    }));

    return { nodes: nodesData, edges: edgesData };
  }, [nodes, edges]);

  const loadPipelineToCanvas = useCallback((pipeline: PipelineVersion) => {
    setCurrentPipeline(pipeline);

    const newNodes: Node[] = pipeline.dag.nodes.map((node) => ({
      id: node.id,
      type: node.type,
      position: node.position || { x: 100, y: 100 },
      data: {
        label: node.label,
        type: node.type,
        icon: getNodeIcon(node.type),
        config: node.data,
      },
    }));

    const newEdges: Edge[] = pipeline.dag.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      animated: true,
      type: 'smoothstep',
      style: { stroke: '#6366f1', strokeWidth: 2 },
    }));

    const maxNodeId = Math.max(0, ...newNodes.map((n) => {
      const match = n.id.match(/node_(\d+)/);
      return match ? parseInt(match[1]) : 0;
    }));
    nodeIdCounter = maxNodeId;

    setNodes(newNodes);
    setEdges(newEdges);
    setSelectedNode(null);
    setExecutionResults([]);
    setExecutionError(null);
    setShowResults(false);
  }, [setNodes, setEdges]);

  const executePipeline = useCallback(async () => {
    if (nodes.length === 0) {
      setExecutionError('请先添加节点到画布');
      setShowResults(true);
      return;
    }

    setIsExecuting(true);
    setExecutionError(null);
    setExecutionResults([]);
    setShowResults(true);

    const dag = prepareDAG();

    try {
      const response = await api.executePipeline(dag, currentPipeline?.id);

      if (response.success) {
        setExecutionResults(response.results);
      } else {
        throw new Error(response.error || '执行失败');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      setExecutionError(errorMessage);
    } finally {
      setIsExecuting(false);
    }
  }, [nodes, prepareDAG, currentPipeline]);

  const clearCanvas = useCallback(() => {
    setNodes([]);
    setEdges([]);
    setSelectedNode(null);
    setExecutionResults([]);
    setExecutionError(null);
    setShowResults(false);
    setCurrentPipeline(null);
  }, [setNodes, setEdges]);

  useEffect(() => {
    const currentSelectedNode = nodes.find((n) => n.id === selectedNode?.id);
    if (currentSelectedNode && selectedNode) {
      if (JSON.stringify(currentSelectedNode) !== JSON.stringify(selectedNode)) {
        setSelectedNode(currentSelectedNode);
      }
    }
  }, [nodes, selectedNode]);

  return (
    <div className="h-screen w-full flex flex-col bg-gray-100">
      <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <div className="text-2xl">⚡</div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-gray-800">ETL 数据管道设计器</h1>
              {currentPipeline && (
                <span className="px-2 py-0.5 bg-primary-100 text-primary-700 text-xs rounded-full">
                  {currentPipeline.name} (v{currentPipeline.version})
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500">拖拽式可视化数据处理平台</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500 mr-2">
            节点: {nodes.length} | 连线: {edges.length}
          </span>
          
          <button
            onClick={() => setShowCompareModal(true)}
            className="px-3 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors flex items-center gap-1"
          >
            <span>📊</span>
            对比
          </button>

          <button
            onClick={() => setShowLoadModal(true)}
            className="px-3 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors flex items-center gap-1"
          >
            <span>📂</span>
            加载
          </button>

          <button
            onClick={() => setShowSaveModal(true)}
            className="px-3 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors flex items-center gap-1"
          >
            <span>💾</span>
            {currentPipeline ? '更新' : '保存'}
          </button>

          <button
            onClick={clearCanvas}
            className="px-3 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
          >
            清空
          </button>

          <button
            onClick={executePipeline}
            disabled={isExecuting}
            className="px-6 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 disabled:bg-primary-300 disabled:cursor-not-allowed rounded-md transition-colors flex items-center gap-2"
          >
            {isExecuting ? (
              <>
                <span className="animate-spin">⏳</span>
                执行中...
              </>
            ) : (
              <>
                <span>▶️</span>
                运行管道
              </>
            )}
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <NodePanel onDragStart={onDragStart} />

        <div className="flex-1 relative" ref={reactFlowWrapper}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={setReactFlowInstance}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            fitView
            snapToGrid
            snapGrid={[15, 15]}
            defaultEdgeOptions={{
              type: 'smoothstep',
              animated: true,
              style: { stroke: '#6366f1', strokeWidth: 2 },
            }}
          >
            <Controls className="bg-white border border-gray-200 rounded-lg shadow-md" />
            <MiniMap
              className="bg-white border border-gray-200 rounded-lg shadow-md"
              nodeColor={(node) => {
                const type = node.data.type as string;
                switch (type) {
                  case 'read_csv':
                    return '#22c55e';
                  case 'filter':
                    return '#3b82f6';
                  case 'aggregate':
                    return '#a855f7';
                  case 'transform':
                    return '#f97316';
                  case 'save_db':
                    return '#ef4444';
                  default:
                    return '#6b7280';
                }
              }}
            />
            <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#e5e7eb" />
          </ReactFlow>

          {nodes.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center text-gray-400">
                <div className="text-6xl mb-4">🎯</div>
                <p className="text-lg font-medium">从左侧组件库拖拽节点开始</p>
                <p className="text-sm mt-2">通过连线构建数据处理管道</p>
              </div>
            </div>
          )}
        </div>

        <PropertyPanel selectedNode={selectedNode} onUpdateNode={onUpdateNode} />
      </div>

      {showResults && (
        <ResultPanel
          results={executionResults}
          isLoading={isExecuting}
          error={executionError}
          onClose={() => {
            setShowResults(false);
            setExecutionError(null);
          }}
        />
      )}

      <SavePipelineModal
        isOpen={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        existingPipeline={currentPipeline}
        onSave={async (name, description) => {
          const dag = prepareDAG();
          const pipeline = await api.savePipeline({
            id: currentPipeline?.id,
            name,
            description,
            dag,
          });
          setCurrentPipeline(pipeline);
          return pipeline;
        }}
      />

      <LoadPipelineModal
        isOpen={showLoadModal}
        onClose={() => setShowLoadModal(false)}
        onLoad={loadPipelineToCanvas}
      />

      <CompareModal
        isOpen={showCompareModal}
        onClose={() => setShowCompareModal(false)}
        currentDAG={nodes.length > 0 ? prepareDAG() : undefined}
        currentResults={executionResults.length > 0 ? executionResults : undefined}
      />
    </div>
  );
};

function getNodeIcon(type: string): string {
  const icons: Record<string, string> = {
    read_csv: '📂',
    filter: '🔍',
    aggregate: '📊',
    transform: '🔄',
    save_db: '💾',
  };
  return icons[type] || '📦';
}

const App: React.FC = () => {
  return (
    <ReactFlowProvider>
      <FlowCanvas />
    </ReactFlowProvider>
  );
};

export default App;
