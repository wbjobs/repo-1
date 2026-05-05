import React from 'react';
import { NodeTypeInfo } from '../types';

const nodeTypes: NodeTypeInfo[] = [
  {
    type: 'read_csv',
    label: '读取 CSV',
    description: '从 CSV 文件读取数据',
    icon: '📂',
    category: 'source',
    defaultData: { limit: 10 }
  },
  {
    type: 'filter',
    label: '过滤',
    description: '根据条件过滤数据',
    icon: '🔍',
    category: 'transform',
    defaultData: { field: '', operator: 'equals', value: '' }
  },
  {
    type: 'aggregate',
    label: '聚合',
    description: '对数据进行聚合计算',
    icon: '📊',
    category: 'transform',
    defaultData: { groupBy: '', aggField: '', aggFunc: 'count' }
  },
  {
    type: 'transform',
    label: '转换',
    description: '转换数据字段',
    icon: '🔄',
    category: 'transform',
    defaultData: { transformType: 'uppercase', sourceField: '', targetField: '' }
  },
  {
    type: 'save_db',
    label: '保存数据库',
    description: '将数据保存到数据库',
    icon: '💾',
    category: 'sink',
    defaultData: { tableName: 'etl_output' }
  }
];

interface NodePanelProps {
  onDragStart: (event: React.DragEvent, nodeType: NodeTypeInfo) => void;
}

const NodePanel: React.FC<NodePanelProps> = ({ onDragStart }) => {
  const sourceNodes = nodeTypes.filter(n => n.category === 'source');
  const transformNodes = nodeTypes.filter(n => n.category === 'transform');
  const sinkNodes = nodeTypes.filter(n => n.category === 'sink');

  const renderNodeItem = (nodeType: NodeTypeInfo) => (
    <div
      key={nodeType.type}
      className="node-panel-item flex items-center gap-3"
      draggable
      onDragStart={(e) => onDragStart(e, nodeType)}
    >
      <span className="text-2xl">{nodeType.icon}</span>
      <div>
        <div className="font-medium text-gray-800 text-sm">{nodeType.label}</div>
        <div className="text-xs text-gray-500">{nodeType.description}</div>
      </div>
    </div>
  );

  return (
    <div className="w-64 bg-gray-50 border-r border-gray-200 h-full flex flex-col">
      <div className="p-4 border-b border-gray-200 bg-white">
        <h2 className="text-lg font-semibold text-gray-800">组件库</h2>
        <p className="text-xs text-gray-500 mt-1">拖拽组件到画布创建管道</p>
      </div>

      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
        <div className="mb-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            数据源
          </h3>
          {sourceNodes.map(renderNodeItem)}
        </div>

        <div className="mb-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            数据转换
          </h3>
          {transformNodes.map(renderNodeItem)}
        </div>

        <div>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
            数据输出
          </h3>
          {sinkNodes.map(renderNodeItem)}
        </div>
      </div>
    </div>
  );
};

export default NodePanel;
