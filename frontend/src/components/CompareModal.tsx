import React, { useState, useEffect } from 'react';
import {
  PipelineVersion,
  DAG,
  NodeExecutionResult,
  CompareResponse,
} from '../types';
import { api } from '../services/api';
import DiffView from './DiffView';

interface CompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDAG?: DAG;
  currentResults?: NodeExecutionResult[];
}

const CompareModal: React.FC<CompareModalProps> = ({
  isOpen,
  onClose,
  currentDAG,
  currentResults,
}) => {
  const [pipelines, setPipelines] = useState<PipelineVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [compareResult, setCompareResult] = useState<CompareResponse | null>(null);
  const [error, setError] = useState('');

  const [compareMode, setCompareMode] = useState<'saved' | 'current'>('saved');
  const [pipelineAId, setPipelineAId] = useState('');
  const [pipelineBId, setPipelineBId] = useState('');
  const [useCurrentAsB, setUseCurrentAsB] = useState(true);

  useEffect(() => {
    if (isOpen) {
      loadPipelines();
      setCompareResult(null);
      setError('');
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

  const handleCompare = async () => {
    setComparing(true);
    setError('');

    try {
      let params: {
        pipelineAId?: string;
        pipelineBId?: string;
        dagA?: DAG;
        dagB?: DAG;
        resultsA?: NodeExecutionResult[];
        resultsB?: NodeExecutionResult[];
      } = {};

      if (compareMode === 'current' && currentDAG) {
        if (!pipelineAId) {
          setError('请选择一个已保存的管道作为版本 A');
          setComparing(false);
          return;
        }

        const pipelineA = pipelines.find(p => p.id === pipelineAId);
        if (!pipelineA) {
          setError('选择的管道不存在');
          setComparing(false);
          return;
        }

        params = {
          dagA: pipelineA.dag,
          dagB: currentDAG,
          resultsB: currentResults,
        };
      } else {
        if (!pipelineAId || !pipelineBId) {
          setError('请选择两个管道进行对比');
          setComparing(false);
          return;
        }

        if (pipelineAId === pipelineBId) {
          setError('请选择两个不同的管道');
          setComparing(false);
          return;
        }

        params = {
          pipelineAId,
          pipelineBId,
        };
      }

      const result = await api.comparePipelines(params);
      setCompareResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : '对比失败');
    } finally {
      setComparing(false);
    }
  };

  if (compareResult) {
    return (
      <DiffView
        diff={compareResult.diff}
        resultsA={compareResult.results_a}
        resultsB={compareResult.results_b}
        onClose={() => {
          setCompareResult(null);
          onClose();
        }}
      />
    );
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-2xl max-w-lg w-full mx-4">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800">版本对比</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ✕
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="compareMode"
                checked={compareMode === 'saved'}
                onChange={() => setCompareMode('saved')}
                className="text-primary-600"
              />
              <span className="text-sm text-gray-700">对比两个已保存的管道</span>
            </label>
            {currentDAG && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="compareMode"
                  checked={compareMode === 'current'}
                  onChange={() => setCompareMode('current')}
                  className="text-primary-600"
                />
                <span className="text-sm text-gray-700">与当前画布对比</span>
              </label>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
              <span className="ml-3 text-gray-600">加载中...</span>
            </div>
          ) : pipelines.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <div className="text-4xl mb-2">📭</div>
              <p>暂无保存的管道</p>
              <p className="text-sm mt-1">请先保存管道后再进行对比</p>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  版本 A (基准)
                </label>
                <select
                  value={pipelineAId}
                  onChange={(e) => setPipelineAId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">请选择管道...</option>
                  {pipelines.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                      disabled={compareMode === 'saved' && p.id === pipelineBId}
                    >
                      {p.name} (v{p.version})
                    </option>
                  ))}
                </select>
              </div>

              {compareMode === 'saved' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    版本 B
                  </label>
                  <select
                    value={pipelineBId}
                    onChange={(e) => setPipelineBId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">请选择管道...</option>
                    {pipelines.map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                        disabled={p.id === pipelineAId}
                      >
                        {p.name} (v{p.version})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-3 bg-primary-50 border border-primary-200 rounded-lg">
                  <p className="text-sm text-primary-700">
                    <span className="font-medium">版本 B:</span> 当前画布中的管道
                    {currentResults && currentResults.length > 0 && (
                      <span className="text-xs ml-2">
                        (已有执行结果，将直接对比数据)
                      </span>
                    )}
                  </p>
                </div>
              )}
            </>
          )}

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
            onClick={handleCompare}
            disabled={comparing || pipelines.length === 0 || !pipelineAId}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 disabled:bg-primary-300 disabled:cursor-not-allowed rounded-md transition-colors flex items-center gap-2"
          >
            {comparing ? (
              <>
                <span className="animate-spin">⏳</span>
                对比中...
              </>
            ) : (
              <>
                <span>📊</span>
                开始对比
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CompareModal;
