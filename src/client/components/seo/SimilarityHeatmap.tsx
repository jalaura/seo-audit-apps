import { useMemo, useState } from 'react';
import clsx from 'clsx';

interface HeatmapData {
  pages: { id: string; url: string; title?: string }[];
  matrix: number[][];
}

interface SimilarityHeatmapProps {
  data: HeatmapData;
  maxSize?: number;
}

export function SimilarityHeatmap({ data, maxSize = 20 }: SimilarityHeatmapProps) {
  const [hoveredCell, setHoveredCell] = useState<{ row: number; col: number } | null>(null);

  const displayData = useMemo(() => {
    if (data.pages.length <= maxSize) return data;

    return {
      pages: data.pages.slice(0, maxSize),
      matrix: data.matrix.slice(0, maxSize).map(row => row.slice(0, maxSize)),
    };
  }, [data, maxSize]);

  const getColor = (value: number) => {
    if (value >= 0.8) return 'bg-red-500';
    if (value >= 0.6) return 'bg-orange-500';
    if (value >= 0.4) return 'bg-yellow-500';
    if (value >= 0.2) return 'bg-green-400';
    return 'bg-green-200';
  };

  const getTextColor = (value: number) => {
    if (value >= 0.6) return 'text-white';
    return 'text-surface-800';
  };

  const getUrlPath = (url: string) => {
    try {
      const parsed = new URL(url);
      return parsed.pathname || '/';
    } catch {
      return url;
    }
  };

  const truncatePath = (path: string, maxLen: number = 20) => {
    if (path.length <= maxLen) return path;
    return '...' + path.slice(-maxLen + 3);
  };

  if (displayData.pages.length === 0) {
    return (
      <div className="text-center py-8 text-surface-500">
        <p>No data available for heatmap visualization</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <div className="inline-block min-w-full">
        {/* Legend */}
        <div className="flex items-center justify-end gap-4 mb-4 text-xs text-surface-600">
          <span>Similarity:</span>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 bg-green-200 rounded" />
            <span>Low</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 bg-yellow-500 rounded" />
            <span>Medium</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-4 bg-red-500 rounded" />
            <span>High</span>
          </div>
        </div>

        <div className="flex">
          {/* Y-axis labels */}
          <div className="flex flex-col" style={{ width: '120px' }}>
            <div className="h-8" /> {/* Spacer for header row */}
            {displayData.pages.map((page, index) => (
              <div
                key={page.id}
                className="h-8 flex items-center text-xs text-surface-600 truncate pr-2"
                title={page.url}
              >
                {truncatePath(getUrlPath(page.url))}
              </div>
            ))}
          </div>

          {/* Matrix */}
          <div className="flex-1 overflow-x-auto">
            {/* X-axis labels */}
            <div className="flex h-8">
              {displayData.pages.map((page, index) => (
                <div
                  key={page.id}
                  className="w-8 flex-shrink-0 flex items-end justify-center pb-1"
                  title={page.url}
                >
                  <span
                    className="text-xs text-surface-600 origin-bottom-left rotate-45 whitespace-nowrap"
                    style={{ maxWidth: '60px' }}
                  >
                    {index + 1}
                  </span>
                </div>
              ))}
            </div>

            {/* Grid */}
            <div>
              {displayData.matrix.map((row, rowIndex) => (
                <div key={rowIndex} className="flex">
                  {row.map((value, colIndex) => (
                    <div
                      key={colIndex}
                      className={clsx(
                        'w-8 h-8 flex-shrink-0 flex items-center justify-center text-xs font-medium transition-all duration-150 cursor-pointer',
                        rowIndex === colIndex ? 'bg-surface-300' : getColor(value),
                        getTextColor(value),
                        hoveredCell?.row === rowIndex && 'ring-2 ring-blue-500 z-10',
                        hoveredCell?.col === colIndex && 'ring-2 ring-blue-500 z-10'
                      )}
                      onMouseEnter={() => setHoveredCell({ row: rowIndex, col: colIndex })}
                      onMouseLeave={() => setHoveredCell(null)}
                      title={`${getUrlPath(displayData.pages[rowIndex].url)} vs ${getUrlPath(displayData.pages[colIndex].url)}: ${Math.round(value * 100)}%`}
                    >
                      {rowIndex === colIndex ? '-' : Math.round(value * 100)}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Hover tooltip */}
        {hoveredCell && hoveredCell.row !== hoveredCell.col && (
          <div className="mt-4 p-3 bg-surface-100 rounded-lg text-sm">
            <div className="font-medium mb-2">
              Similarity: {Math.round(displayData.matrix[hoveredCell.row][hoveredCell.col] * 100)}%
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-surface-500">Page 1:</span>
                <p className="truncate">{displayData.pages[hoveredCell.row].url}</p>
              </div>
              <div>
                <span className="text-surface-500">Page 2:</span>
                <p className="truncate">{displayData.pages[hoveredCell.col].url}</p>
              </div>
            </div>
          </div>
        )}

        {data.pages.length > maxSize && (
          <p className="text-xs text-surface-500 mt-4">
            Showing top {maxSize} pages by SEO score. Total pages: {data.pages.length}
          </p>
        )}
      </div>
    </div>
  );
}
