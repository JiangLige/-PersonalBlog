'use client';

import React from 'react';
import { Bar, BarGroup } from '@visx/shape';
import { Group } from '@visx/group';
import { scaleBand, scaleLinear, scaleOrdinal } from '@visx/scale';
import { AxisBottom, AxisLeft } from '@visx/axis';
import { GridRows } from '@visx/grid';
import { localPoint } from '@visx/event';
import { useTooltip, TooltipWithBounds } from '@visx/tooltip';
import { ParentSize } from '@visx/responsive';

export type RevenueData = {
  date: string;
  actual: number;
  projected: number;
};

interface RevenueChartProps {
  data: RevenueData[];
  width?: number;
  height?: number;
}

const defaultMargin = { top: 40, right: 30, bottom: 40, left: 40 };

export default function RevenueChart({ data, width = 800, height = 300 }: RevenueChartProps) {
  const {
    showTooltip,
    hideTooltip,
    tooltipData,
    tooltipLeft = 0,
    tooltipTop = 0,
  } = useTooltip<{ actual: number; projected: number; date: string }>();

  if (width < 10) return null;

  const margin = defaultMargin;
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const xScale = scaleBand<string>({
    domain: data.map(d => d.date),
    padding: 0.2,
  });
  xScale.range([0, innerWidth]);

  const maxValue = Math.max(...data.map(d => Math.max(d.actual, d.projected)));
  const yMax = Math.ceil(maxValue / 100) * 100;

  const yScale = scaleLinear<number>({
    domain: [0, yMax],
    nice: true,
  });
  yScale.range([innerHeight, 0]);

  const colorScale = scaleOrdinal<string>({
    domain: ['actual', 'projected'],
    range: ['#10B981', '#A7F3D0'],
  });

  const barGroupWidth = xScale.bandwidth() * 0.8;
  const barWidth = barGroupWidth / 2;

  return (
    <div className="w-full relative">
      <svg width={width} height={height}>
        <Group left={margin.left} top={margin.top}>
          <GridRows
            scale={yScale}
            width={innerWidth}
            stroke="#e5e7eb"
            strokeDasharray="4,4"
          />
          <AxisBottom
            scale={xScale}
            top={innerHeight}
            tickLabelProps={{
              fill: '#6b7280',
              fontSize: 10,
            }}
            tickFormat={(d) => {
              const date = new Date(d);
              return `Mar ${date.getDate()}`;
            }}
          />
          <AxisLeft
            scale={yScale}
            tickLabelProps={{
              fill: '#6b7280',
              fontSize: 10,
            }}
            tickFormat={(d) => `$${d}`}
          />
          <BarGroup
            data={data}
            keys={['actual', 'projected']}
            x0={(d) => d.date}
            x0Scale={xScale}
            x1Scale={scaleBand<number>({
              domain: [0, 1],
              padding: 0.1,
            })}
            yScale={yScale}
            color={colorScale}
          >
            {(barGroups) => (
              barGroups.map((barGroup) => (
                <Group key={`bar-group-${barGroup.index}`}>
                  {barGroup.bars.map((bar) => (
                    <Bar
                      key={`bar-${bar.index}`}
                      x={bar.x}
                      y={bar.y}
                      width={bar.width}
                      height={bar.height}
                      fill={bar.color}
                      radius={[4, 4, 0, 0]}
                      onMouseMove={(event) => {
                        const point = localPoint(event);
                        if (!point) return;
                        showTooltip({
                          tooltipData: {
                            actual: barGroup.data.actual,
                            projected: barGroup.data.projected,
                            date: barGroup.data.date,
                          },
                          tooltipLeft: point.x + margin.left,
                          tooltipTop: point.y + margin.top - 50,
                        });
                      }}
                      onMouseLeave={hideTooltip}
                      style={{ cursor: 'pointer' }}
                    />
                  ))}
                </Group>
              ))
            )}
          </BarGroup>
        </Group>
      </svg>
      {tooltipData && (
        <TooltipWithBounds
          key={Math.random()}
          left={tooltipLeft}
          top={tooltipTop}
          className="bg-gray-900 text-white p-3 rounded-lg shadow-xl text-sm"
        >
          <div className="font-semibold mb-1">
            {new Date(tooltipData.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </div>
          <div className="flex gap-2">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colorScale('actual') }} />
              <span>Actual: ${tooltipData.actual}</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colorScale('projected') }} />
              <span>Projected: ${tooltipData.projected}</span>
            </div>
          </div>
        </TooltipWithBounds>
      )}
    </div>
  );
}

export function generateMockRevenueData(): RevenueData[] {
  const startDate = new Date(2024, 2, 1);
  const data: RevenueData[] = [];
  
  for (let i = 0; i < 30; i++) {
    const date = new Date(startDate);
    date.setDate(date.getDate() + i);
    
    const actual = Math.floor(Math.random() * 200 + 50);
    const projected = actual + Math.floor(Math.random() * 50 - 25);
    
    data.push({
      date: date.toISOString(),
      actual,
      projected,
    });
  }
  
  return data;
}
