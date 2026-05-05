import React, { useState } from 'react';
import { NodeExecutionResult, DataRow } from '../types';

interface ResultPanelProps {
  results: NodeExecutionResult[];
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
}

const ResultPanel: React.FC<ResultPanelProps> = ({ results, isLoading, error, onClose }) => {
  const [selectedResult, setSelectedResult] = useState<number | null>(null);

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-8 shadow-2xl">
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mb-4"></div>
            <p className="text-gray-600">正在执行管道...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-6 shadow-2xl max-w-md w-full mx-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-red-600">执行错误</h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>
          <div className="bg-red-50 border border-red-200 rounded-md p-4">
            <p className="text-red-700 text-sm">{error}</p>
          </div>
          <button
            onClick={onClose}
            className="mt-4 w-full bg-gray-200 hover:bg-gray-300 text-gray-700 py-2 rounded-md transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    );
  }

  if (results.length === 0) {
    return null;
  }

  const getNodeLabel = (nodeType: string): string => {
    const labels: Record<string, string> = {
      read_csv: '读取 CSV',
      filter: '过滤',
      aggregate: '聚合',
      transform: '转换',
      save_db: '保存数据库'
    };
    return labels[nodeType] || nodeType;
  };

  const getNodeIcon = (nodeType: string): string => {
    const icons: Record<string, string> = {
      read_csv: '📂',
      filter: '🔍',
      aggregate: '📊',
      transform: '🔄',
      save_db: '💾'
    };
    return icons[nodeType] || '📦';
  };

  const renderDataTable = (data: DataRow[]) => {
    if (data.length === 0) {
      return <p className="text-gray-500 text-sm">无数据</p>;
    }

    const columns = Object.keys(data[0]);

    return (
      <div className="overflow-x-auto max-h-96">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              {columns.map((col) => (
                <th
                  key={col}
                  className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {data.map((row, rowIndex) => (
              <tr key={rowIndex} className={rowIndex % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                {columns.map((col) => (
                  <td key={col} className="px-4 py-2 whitespace-nowrap text-sm text-gray-700">
                    {String(row[col] ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const selectedResultData = selectedResult !== null ? results[selectedResult] : null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-2xl max-w-6xl w-full mx-4 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800">执行结果</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          <div className="w-64 border-r border-gray-200 overflow-y-auto">
            <div className="p-3 space-y-2">
              {results.map((result, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedResult(index)}
                  className={`w-full p-3 rounded-lg text-left transition-colors ${
                    selectedResult === index
                      ? 'bg-primary-100 border-2 border-primary-500'
                      : 'bg-gray-50 border-2 border-transparent hover:bg-gray-100'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{getNodeIcon(result.node_type)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm text-gray-800 truncate">
                        {getNodeLabel(result.node_type)}
                      </div>
                      <div className="text-xs text-gray-500 truncate">
                        {result.node_id}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        result.status === 'success'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {result.status === 'success' ? '成功' : '失败'}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-gray-500">
                    {result.data.length} 条记录
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-hidden flex flex-col">
            {selectedResultData ? (
              <>
                <div className="p-4 border-b border-gray-200 bg-gray-50">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{getNodeIcon(selectedResultData.node_type)}</span>
                    <div>
                      <h4 className="font-semibold text-gray-800">
                        {getNodeLabel(selectedResultData.node_type)}
                      </h4>
                      <p className="text-sm text-gray-500">
                        节点 ID: {selectedResultData.node_id}
                      </p>
                    </div>
                    <div className="ml-auto">
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-medium ${
                          selectedResultData.status === 'success'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {selectedResultData.status === 'success'
                          ? `成功 - ${selectedResultData.data.length} 条记录`
                          : '失败'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex-1 overflow-auto p-4">
                  {selectedResultData.error ? (
                    <div className="bg-red-50 border border-red-200 rounded-md p-4">
                      <p className="text-red-700">{selectedResultData.error}</p>
                    </div>
                  ) : (
                    renderDataTable(selectedResultData.data)
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-400">
                <div className="text-center">
                  <div className="text-4xl mb-2">👈</div>
                  <p>选择左侧节点查看结果</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-end">
          <button
            onClick={onClose}
            className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-6 py-2 rounded-md transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};

export default ResultPanel;
