import React, { useState } from 'react';
import {
  PipelineDiff,
  NodeDiff,
  DataDiff,
  DataRow,
  ModifiedRow,
  NodeExecutionResult,
} from '../types';

interface DiffViewProps {
  diff: PipelineDiff;
  resultsA: NodeExecutionResult[];
  resultsB: NodeExecutionResult[];
  onClose: () => void;
}

const DiffView: React.FC<DiffViewProps> = ({
  diff,
  resultsA,
  resultsB,
  onClose,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'nodes' | 'data'>('nodes');

  const changedNodes = diff.node_diffs.filter(n => n.changed);
  const unchangedNodes = diff.node_diffs.filter(n => !n.changed);

  const getNodeLabel = (nodeType: string) => {
    const labels: Record<string, string> = {
      read_csv: '读取 CSV',
      filter: '过滤',
      aggregate: '聚合',
      transform: '转换',
      save_db: '保存数据库',
    };
    return labels[nodeType] || nodeType;
  };

  const getChangeTypeLabel = (changeType?: string) => {
    const labels: Record<string, string> = {
      added: '新增',
      removed: '删除',
      config: '配置变更',
      type: '类型变更',
      data: '数据变更',
    };
    return labels[changeType || ''] || '变更';
  };

  const getChangeTypeColor = (changeType?: string) => {
    const colors: Record<string, string> = {
      added: 'bg-green-100 text-green-800',
      removed: 'bg-red-100 text-red-800',
      config: 'bg-yellow-100 text-yellow-800',
      type: 'bg-purple-100 text-purple-800',
      data: 'bg-blue-100 text-blue-800',
    };
    return colors[changeType || ''] || 'bg-gray-100 text-gray-800';
  };

  const renderNodeDiff = (nodeDiff: NodeDiff) => {
    const dataDiff = diff.data_diffs[nodeDiff.node_id];

    return (
      <div
        key={nodeDiff.node_id}
        onClick={() => setSelectedNodeId(nodeDiff.node_id)}
        className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
          selectedNodeId === nodeDiff.node_id
            ? 'border-primary-500 bg-primary-50'
            : 'border-gray-200 hover:border-gray-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-800">
              {nodeDiff.node_label || getNodeLabel(nodeDiff.node_type)}
            </span>
            <span className="text-xs text-gray-400">
              {nodeDiff.node_id}
            </span>
          </div>
          {nodeDiff.changed && (
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getChangeTypeColor(nodeDiff.change_type)}`}>
              {getChangeTypeLabel(nodeDiff.change_type)}
            </span>
          )}
        </div>

        {nodeDiff.config_diff && (
          <div className="mt-2 space-y-1">
            {Object.entries(nodeDiff.config_diff).map(([key, value]) => (
              <div key={key} className="flex items-center gap-2 text-sm">
                <span className="text-gray-500">{key}:</span>
                {value.old !== undefined && value.old !== null && (
                  <span className="text-red-600 line-through">
                    {String(value.old)}
                  </span>
                )}
                {value.old !== undefined && value.new !== undefined && (
                  <span className="text-gray-400">→</span>
                )}
                {value.new !== undefined && value.new !== null && (
                  <span className="text-green-600 font-medium">
                    {String(value.new)}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {dataDiff && (
          <div className="mt-2 flex items-center gap-4 text-xs text-gray-500">
            {dataDiff.added.length > 0 && (
              <span className="text-green-600">
                +{dataDiff.added.length} 新增
              </span>
            )}
            {dataDiff.removed.length > 0 && (
              <span className="text-red-600">
                -{dataDiff.removed.length} 删除
              </span>
            )}
            {dataDiff.modified.length > 0 && (
              <span className="text-yellow-600">
                ~{dataDiff.modified.length} 修改
              </span>
            )}
            {dataDiff.unchanged.length > 0 && (
              <span className="text-gray-400">
                {dataDiff.unchanged.length} 不变
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderDataTable = (
    rows: DataRow[],
    rowType: 'added' | 'removed' | 'unchanged'
  ) => {
    if (rows.length === 0) return null;

    const bgClass = {
      added: 'bg-green-50',
      removed: 'bg-red-50',
      unchanged: 'bg-white',
    }[rowType];

    const prefix = {
      added: '+',
      removed: '-',
      unchanged: '',
    }[rowType];

    const textClass = {
      added: 'text-green-700',
      removed: 'text-red-700',
      unchanged: 'text-gray-700',
    }[rowType];

    const columns = Object.keys(rows[0] || {});

    return (
      <div className="space-y-1">
        {rows.map((row, idx) => (
          <div key={idx} className={`p-2 rounded ${bgClass} ${textClass} text-sm`}>
            <span className="font-mono mr-2">{prefix}</span>
            {columns.map((col) => (
              <span key={col} className="mr-4">
                <span className="text-gray-500">{col}:</span>{' '}
                {String(row[col] ?? '')}
              </span>
            ))}
          </div>
        ))}
      </div>
    );
  };

  const renderModifiedRows = (rows: ModifiedRow[]) => {
    if (rows.length === 0) return null;

    return (
      <div className="space-y-2">
        {rows.map((row, idx) => (
          <div key={idx} className="border border-yellow-200 rounded-lg p-3 bg-yellow-50">
            <div className="text-xs font-medium text-yellow-700 mb-2">修改的行 #{idx + 1}</div>
            {Object.entries(row.fields).map(([field, diff]) => (
              <div key={field} className="flex items-center gap-2 text-sm">
                <span className="text-gray-500 w-24">{field}:</span>
                <span className="text-red-600 line-through">
                  {String(diff.old_value ?? '')}
                </span>
                <span className="text-gray-400">→</span>
                <span className="text-green-600 font-medium">
                  {String(diff.new_value ?? '')}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  };

  const selectedDataDiff = selectedNodeId ? diff.data_diffs[selectedNodeId] : null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-2xl max-w-6xl w-full mx-4 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div>
            <h3 className="text-lg font-semibold text-gray-800">版本对比</h3>
            <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 bg-blue-500 rounded-full"></span>
                {diff.pipeline_a_name}
              </span>
              <span className="text-gray-400">vs</span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 bg-green-500 rounded-full"></span>
                {diff.pipeline_b_name}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ✕
          </button>
        </div>

        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setViewMode('nodes')}
            className={`px-4 py-2 text-sm font-medium ${
              viewMode === 'nodes'
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            节点差异 ({changedNodes.length + unchangedNodes.length})
          </button>
          {selectedDataDiff && (
            <button
              onClick={() => setViewMode('data')}
              className={`px-4 py-2 text-sm font-medium ${
                viewMode === 'data'
                  ? 'text-primary-600 border-b-2 border-primary-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              数据差异
            </button>
          )}
        </div>

        <div className="flex-1 overflow-hidden flex">
          {viewMode === 'nodes' ? (
            <div className="flex-1 overflow-y-auto p-4">
              {changedNodes.length > 0 && (
                <div className="mb-6">
                  <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
                    有变更的节点 ({changedNodes.length})
                  </h4>
                  <div className="space-y-2">
                    {changedNodes.map(renderNodeDiff)}
                  </div>
                </div>
              )}

              {unchangedNodes.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 bg-gray-300 rounded-full"></span>
                    无变更的节点 ({unchangedNodes.length})
                  </h4>
                  <div className="space-y-2">
                    {unchangedNodes.map(renderNodeDiff)}
                  </div>
                </div>
              )}

              {changedNodes.length === 0 && unchangedNodes.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                  <div className="text-4xl mb-2">📊</div>
                  <p>暂无节点差异信息</p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4">
              {selectedDataDiff ? (
                <div className="space-y-6">
                  <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600">
                    <span className="font-medium">{selectedDataDiff.node_label}</span>
                    <span className="mx-2 text-gray-400">|</span>
                    版本 A: {selectedDataDiff.count_a} 条
                    <span className="mx-2 text-gray-400">→</span>
                    版本 B: {selectedDataDiff.count_b} 条
                  </div>

                  {selectedDataDiff.added.length > 0 && (
                    <div>
                      <h5 className="text-sm font-semibold text-green-700 mb-2 flex items-center gap-2">
                        <span className="w-4 h-4 bg-green-100 rounded flex items-center justify-center text-green-600 text-xs">+</span>
                        新增行 ({selectedDataDiff.added.length})
                      </h5>
                      {renderDataTable(selectedDataDiff.added, 'added')}
                    </div>
                  )}

                  {selectedDataDiff.removed.length > 0 && (
                    <div>
                      <h5 className="text-sm font-semibold text-red-700 mb-2 flex items-center gap-2">
                        <span className="w-4 h-4 bg-red-100 rounded flex items-center justify-center text-red-600 text-xs">-</span>
                        删除行 ({selectedDataDiff.removed.length})
                      </h5>
                      {renderDataTable(selectedDataDiff.removed, 'removed')}
                    </div>
                  )}

                  {selectedDataDiff.modified.length > 0 && (
                    <div>
                      <h5 className="text-sm font-semibold text-yellow-700 mb-2 flex items-center gap-2">
                        <span className="w-4 h-4 bg-yellow-100 rounded flex items-center justify-center text-yellow-600 text-xs">~</span>
                        修改行 ({selectedDataDiff.modified.length})
                      </h5>
                      {renderModifiedRows(selectedDataDiff.modified)}
                    </div>
                  )}

                  {selectedDataDiff.unchanged.length > 0 && (
                    <div>
                      <h5 className="text-sm font-semibold text-gray-500 mb-2 flex items-center gap-2">
                        <span className="w-4 h-4 bg-gray-100 rounded flex items-center justify-center text-gray-500 text-xs">=</span>
                        不变行 ({selectedDataDiff.unchanged.length})
                      </h5>
                      <details className="text-sm">
                        <summary className="cursor-pointer text-gray-500 hover:text-gray-700">
                          点击展开查看
                        </summary>
                        <div className="mt-2">
                          {renderDataTable(selectedDataDiff.unchanged, 'unchanged')}
                        </div>
                      </details>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-gray-400">
                  <div className="text-4xl mb-2">👈</div>
                  <p>选择左侧节点查看数据差异</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};

export default DiffView;
