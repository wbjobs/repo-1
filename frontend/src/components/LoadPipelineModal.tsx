import React, { useState, useEffect } from 'react';
import { PipelineVersion } from '../types';
import { api } from '../services/api';

interface LoadPipelineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoad: (pipeline: PipelineVersion) => void;
  onDelete?: (id: string) => void;
  onCopy?: (id: string, newName: string) => void;
}

const LoadPipelineModal: React.FC<LoadPipelineModalProps> = ({
  isOpen,
  onClose,
  onLoad,
  onDelete,
  onCopy,
}) => {
  const [pipelines, setPipelines] = useState<PipelineVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPipeline, setSelectedPipeline] = useState<PipelineVersion | null>(null);
  const [showCopyModal, setShowCopyModal] = useState(false);
  const [copyName, setCopyName] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      loadPipelines();
      setSelectedPipeline(null);
    }
  }, [isOpen]);

  const loadPipelines = async () => {
    setLoading(true);
    try {
      const data = await api.listPipelines();
      setPipelines(data);
    } catch (err) {
      console.error('Failed to load pipelines:', err);
      setPipelines([]);
    } finally {
      setLoading(false);
    }
  };

  const handleLoad = () => {
    if (selectedPipeline) {
      onLoad(selectedPipeline);
      onClose();
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('确定要删除这个管道吗？此操作不可撤销。')) {
      return;
    }

    setDeletingId(id);
    try {
      await api.deletePipeline(id);
      setPipelines(prev => prev.filter(p => p.id !== id));
      if (selectedPipeline?.id === id) {
        setSelectedPipeline(null);
      }
      onDelete?.(id);
    } catch (err) {
      console.error('Failed to delete pipeline:', err);
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopy = async () => {
    if (!selectedPipeline || !copyName.trim()) return;

    try {
      const newPipeline = await api.copyPipeline(selectedPipeline.id, copyName.trim());
      setPipelines(prev => [...prev, newPipeline]);
      setShowCopyModal(false);
      setCopyName('');
      onCopy?.(newPipeline.id, newPipeline.name);
    } catch (err) {
      console.error('Failed to copy pipeline:', err);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('zh-CN');
  };

  const getNodeIcon = (type: string) => {
    const icons: Record<string, string> = {
      read_csv: '📂',
      filter: '🔍',
      aggregate: '📊',
      transform: '🔄',
      save_db: '💾',
    };
    return icons[type] || '📦';
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full mx-4 max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800">加载管道</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col p-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
              <span className="ml-3 text-gray-600">加载中...</span>
            </div>
          ) : pipelines.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <div className="text-5xl mb-4">📭</div>
              <p className="text-lg">暂无保存的管道</p>
              <p className="text-sm mt-1">设计管道后点击"保存"按钮</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2">
              {pipelines.map((pipeline) => (
                <div
                  key={pipeline.id}
                  onClick={() => setSelectedPipeline(pipeline)}
                  className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
                    selectedPipeline?.id === pipeline.id
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-800 truncate">
                          {pipeline.name}
                        </span>
                        <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                          v{pipeline.version}
                        </span>
                      </div>
                      {pipeline.description && (
                        <p className="text-sm text-gray-500 mt-1 line-clamp-1">
                          {pipeline.description}
                        </p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                        <span>
                          {pipeline.dag.nodes.length} 个节点 · {pipeline.dag.edges.length} 条连线
                        </span>
                        <span>更新: {formatDate(pipeline.updated_at)}</span>
                      </div>
                      <div className="flex items-center gap-1 mt-2">
                        {pipeline.dag.nodes.slice(0, 5).map((node, idx) => (
                          <span
                            key={idx}
                            className="text-sm"
                            title={node.label}
                          >
                            {getNodeIcon(node.type)}
                          </span>
                        ))}
                        {pipeline.dag.nodes.length > 5 && (
                          <span className="text-xs text-gray-400">
                            +{pipeline.dag.nodes.length - 5}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPipeline(pipeline);
                          setCopyName(`${pipeline.name} (副本)`);
                          setShowCopyModal(true);
                        }}
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded"
                        title="复制"
                      >
                        📋
                      </button>
                      <button
                        onClick={(e) => handleDelete(pipeline.id, e)}
                        disabled={deletingId === pipeline.id}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded disabled:opacity-50"
                        title="删除"
                      >
                        {deletingId === pipeline.id ? '⏳' : '🗑️'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleLoad}
            disabled={!selectedPipeline}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 disabled:bg-primary-300 disabled:cursor-not-allowed rounded-md transition-colors"
          >
            加载
          </button>
        </div>
      </div>

      {showCopyModal && selectedPipeline && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full mx-4">
            <div className="p-4 border-b border-gray-200">
              <h4 className="font-semibold text-gray-800">复制管道</h4>
              <p className="text-sm text-gray-500 mt-1">
                原管道: {selectedPipeline.name}
              </p>
            </div>
            <div className="p-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                新管道名称
              </label>
              <input
                type="text"
                value={copyName}
                onChange={(e) => setCopyName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                autoFocus
              />
            </div>
            <div className="flex items-center justify-end gap-3 p-4 border-t border-gray-200 bg-gray-50">
              <button
                onClick={() => setShowCopyModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleCopy}
                disabled={!copyName.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 disabled:bg-primary-300 disabled:cursor-not-allowed rounded-md transition-colors"
              >
                复制
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoadPipelineModal;
