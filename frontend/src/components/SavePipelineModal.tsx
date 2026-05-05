import React, { useState } from 'react';
import { PipelineVersion } from '../types';

interface SavePipelineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string, description: string) => Promise<PipelineVersion>;
  existingPipeline?: PipelineVersion | null;
}

const SavePipelineModal: React.FC<SavePipelineModalProps> = ({
  isOpen,
  onClose,
  onSave,
  existingPipeline,
}) => {
  const [name, setName] = useState(existingPipeline?.name || '');
  const [description, setDescription] = useState(existingPipeline?.description || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setName(existingPipeline?.name || '');
      setDescription(existingPipeline?.description || '');
      setError('');
    }
  }, [isOpen, existingPipeline]);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!name.trim()) {
      setError('请输入管道名称');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await onSave(name.trim(), description.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-2xl max-w-md w-full mx-4">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800">
            {existingPipeline ? '更新管道' : '保存管道'}
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ✕
          </button>
        </div>

        <div className="p-4 space-y-4">
          {existingPipeline && (
            <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
              <p className="text-sm text-blue-700">
                当前管道: <span className="font-medium">{existingPipeline.name}</span>
                <br />
                版本: {existingPipeline.version} | 最后更新: {new Date(existingPipeline.updated_at).toLocaleString()}
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              管道名称 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如: 销售数据处理管道"
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              描述
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="描述这个管道的用途..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3">
              <p className="text-sm text-red-600">{error}</p>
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
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 disabled:bg-primary-300 disabled:cursor-not-allowed rounded-md transition-colors flex items-center gap-2"
          >
            {saving ? (
              <>
                <span className="animate-spin">⏳</span>
                保存中...
              </>
            ) : (
              <>
                <span>💾</span>
                {existingPipeline ? '更新' : '保存'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SavePipelineModal;
