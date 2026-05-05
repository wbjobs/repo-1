import React from 'react';
import { Node } from 'reactflow';

interface PropertyPanelProps {
  selectedNode: Node | null;
  onUpdateNode: (id: string, data: Record<string, unknown>) => void;
}

const PropertyPanel: React.FC<PropertyPanelProps> = ({ selectedNode, onUpdateNode }) => {
  if (!selectedNode) {
    return (
      <div className="w-72 bg-gray-50 border-l border-gray-200 h-full flex items-center justify-center">
        <div className="text-center text-gray-400">
          <div className="text-4xl mb-2">👆</div>
          <p className="text-sm">选择一个节点查看属性</p>
        </div>
      </div>
    );
  }

  const handleChange = (key: string, value: unknown) => {
    const newData = {
      ...selectedNode.data,
      config: {
        ...(selectedNode.data.config as Record<string, unknown> || {}),
        [key]: value
      }
    };
    onUpdateNode(selectedNode.id, newData);
  };

  const config = (selectedNode.data.config as Record<string, unknown>) || {};

  const renderProperties = () => {
    const nodeType = selectedNode.data.type as string;

    switch (nodeType) {
      case 'read_csv':
        return (
          <>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                读取行数限制
              </label>
              <input
                type="number"
                value={(config.limit as number) || 10}
                onChange={(e) => handleChange('limit', parseInt(e.target.value) || 10)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </>
        );

      case 'filter':
        return (
          <>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                字段名
              </label>
              <input
                type="text"
                value={(config.field as string) || ''}
                onChange={(e) => handleChange('field', e.target.value)}
                placeholder="例如: category"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                操作符
              </label>
              <select
                value={(config.operator as string) || 'equals'}
                onChange={(e) => handleChange('operator', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="equals">等于</option>
                <option value="not_equals">不等于</option>
                <option value="greater_than">大于</option>
                <option value="less_than">小于</option>
                <option value="contains">包含</option>
                <option value="starts_with">开头是</option>
                <option value="ends_with">结尾是</option>
              </select>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                比较值
              </label>
              <input
                type="text"
                value={(config.value as string) || ''}
                onChange={(e) => handleChange('value', e.target.value)}
                placeholder="例如: Electronics"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </>
        );

      case 'aggregate':
        return (
          <>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                分组字段
              </label>
              <input
                type="text"
                value={(config.groupBy as string) || ''}
                onChange={(e) => handleChange('groupBy', e.target.value)}
                placeholder="例如: category"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                聚合字段
              </label>
              <input
                type="text"
                value={(config.aggField as string) || ''}
                onChange={(e) => handleChange('aggField', e.target.value)}
                placeholder="例如: total"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                聚合函数
              </label>
              <select
                value={(config.aggFunc as string) || 'count'}
                onChange={(e) => handleChange('aggFunc', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="count">计数 (count)</option>
                <option value="sum">求和 (sum)</option>
                <option value="avg">平均值 (avg)</option>
                <option value="min">最小值 (min)</option>
                <option value="max">最大值 (max)</option>
              </select>
            </div>
          </>
        );

      case 'transform':
        return (
          <>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                转换类型
              </label>
              <select
                value={(config.transformType as string) || 'uppercase'}
                onChange={(e) => handleChange('transformType', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="uppercase">转大写</option>
                <option value="lowercase">转小写</option>
                <option value="trim">去除空格</option>
                <option value="toString">转字符串</option>
                <option value="toNumber">转数字</option>
              </select>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                源字段
              </label>
              <input
                type="text"
                value={(config.sourceField as string) || ''}
                onChange={(e) => handleChange('sourceField', e.target.value)}
                placeholder="例如: product"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                目标字段
              </label>
              <input
                type="text"
                value={(config.targetField as string) || ''}
                onChange={(e) => handleChange('targetField', e.target.value)}
                placeholder="例如: product_upper"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </>
        );

      case 'save_db':
        return (
          <>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                表名
              </label>
              <input
                type="text"
                value={(config.tableName as string) || 'etl_output'}
                onChange={(e) => handleChange('tableName', e.target.value)}
                placeholder="例如: sales_data"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </>
        );

      default:
        return <p className="text-sm text-gray-500">暂无可配置属性</p>;
    }
  };

  return (
    <div className="w-72 bg-gray-50 border-l border-gray-200 h-full flex flex-col">
      <div className="p-4 border-b border-gray-200 bg-white">
        <h2 className="text-lg font-semibold text-gray-800">属性</h2>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-lg">{selectedNode.data.icon as string}</span>
          <span className="text-sm text-gray-600">{selectedNode.data.label as string}</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            节点 ID
          </label>
          <input
            type="text"
            value={selectedNode.id}
            disabled
            className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm bg-gray-100 text-gray-500"
          />
        </div>

        <div className="border-t border-gray-200 pt-4">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
            配置参数
          </h3>
          {renderProperties()}
        </div>
      </div>
    </div>
  );
};

export default PropertyPanel;
