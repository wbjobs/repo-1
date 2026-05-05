import React from 'react';
import { Handle, Position, NodeProps } from 'reactflow';

interface NodeData {
  label: string;
  type: string;
  icon: string;
  description?: string;
  config?: Record<string, unknown>;
}

const getNodeColor = (type: string): { bg: string; border: string } => {
  switch (type) {
    case 'read_csv':
      return { bg: 'bg-green-100', border: 'border-green-400' };
    case 'filter':
      return { bg: 'bg-blue-100', border: 'border-blue-400' };
    case 'aggregate':
      return { bg: 'bg-purple-100', border: 'border-purple-400' };
    case 'transform':
      return { bg: 'bg-orange-100', border: 'border-orange-400' };
    case 'save_db':
      return { bg: 'bg-red-100', border: 'border-red-400' };
    default:
      return { bg: 'bg-gray-100', border: 'border-gray-400' };
  }
};

const getHeaderColor = (type: string): string => {
  switch (type) {
    case 'read_csv':
      return 'bg-green-500';
    case 'filter':
      return 'bg-blue-500';
    case 'aggregate':
      return 'bg-purple-500';
    case 'transform':
      return 'bg-orange-500';
    case 'save_db':
      return 'bg-red-500';
    default:
      return 'bg-gray-500';
  }
};

export const ReadCSVNode: React.FC<NodeProps<NodeData>> = ({ data, selected }) => {
  const colors = getNodeColor('read_csv');
  return (
    <div className={`custom-node ${colors.bg} ${colors.border} ${selected ? 'selected' : ''}`}>
      <div className={`custom-node-header ${getHeaderColor('read_csv')} text-white`}>
        <span>{data.icon}</span>
        <span>{data.label}</span>
      </div>
      <div className="custom-node-body">
        <p>读取 CSV 数据</p>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="handle"
      />
    </div>
  );
};

export const FilterNode: React.FC<NodeProps<NodeData>> = ({ data, selected }) => {
  const colors = getNodeColor('filter');
  return (
    <div className={`custom-node ${colors.bg} ${colors.border} ${selected ? 'selected' : ''}`}>
      <Handle
        type="target"
        position={Position.Left}
        className="handle"
      />
      <div className={`custom-node-header ${getHeaderColor('filter')} text-white`}>
        <span>{data.icon}</span>
        <span>{data.label}</span>
      </div>
      <div className="custom-node-body">
        <p>按条件过滤数据</p>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="handle"
      />
    </div>
  );
};

export const AggregateNode: React.FC<NodeProps<NodeData>> = ({ data, selected }) => {
  const colors = getNodeColor('aggregate');
  return (
    <div className={`custom-node ${colors.bg} ${colors.border} ${selected ? 'selected' : ''}`}>
      <Handle
        type="target"
        position={Position.Left}
        className="handle"
      />
      <div className={`custom-node-header ${getHeaderColor('aggregate')} text-white`}>
        <span>{data.icon}</span>
        <span>{data.label}</span>
      </div>
      <div className="custom-node-body">
        <p>聚合计算数据</p>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="handle"
      />
    </div>
  );
};

export const TransformNode: React.FC<NodeProps<NodeData>> = ({ data, selected }) => {
  const colors = getNodeColor('transform');
  return (
    <div className={`custom-node ${colors.bg} ${colors.border} ${selected ? 'selected' : ''}`}>
      <Handle
        type="target"
        position={Position.Left}
        className="handle"
      />
      <div className={`custom-node-header ${getHeaderColor('transform')} text-white`}>
        <span>{data.icon}</span>
        <span>{data.label}</span>
      </div>
      <div className="custom-node-body">
        <p>转换数据字段</p>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="handle"
      />
    </div>
  );
};

export const SaveDBNode: React.FC<NodeProps<NodeData>> = ({ data, selected }) => {
  const colors = getNodeColor('save_db');
  return (
    <div className={`custom-node ${colors.bg} ${colors.border} ${selected ? 'selected' : ''}`}>
      <Handle
        type="target"
        position={Position.Left}
        className="handle"
      />
      <div className={`custom-node-header ${getHeaderColor('save_db')} text-white`}>
        <span>{data.icon}</span>
        <span>{data.label}</span>
      </div>
      <div className="custom-node-body">
        <p>保存到数据库</p>
      </div>
    </div>
  );
};

export const nodeTypes = {
  read_csv: ReadCSVNode,
  filter: FilterNode,
  aggregate: AggregateNode,
  transform: TransformNode,
  save_db: SaveDBNode,
};
