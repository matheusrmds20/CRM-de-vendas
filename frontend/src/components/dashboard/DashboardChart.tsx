import React, { useMemo } from 'react';
import { Panel } from '../ui/Panel';

export interface DailyBucket {
  date: Date;
  count: number;
  isToday: boolean;
}

export interface DailyLeadsChartProps {
  buckets: DailyBucket[];
  max: number;
}

function shortDay(date: Date): string {
  return date
    .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
    .replace('.', '')
    .toLowerCase();
}

const AREA_HEIGHT = 220;
const X_AXIS_HEIGHT = 22;

/**
 * "Novos leads por dia": barras verticais com legenda Hoje / Dias anteriores.
 * O dia destacado (hoje, se existir) recebe o rótulo "n leads" sobre a barra.
 */
export const DailyLeadsChart: React.FC<DailyLeadsChartProps> = ({ buckets, max }) => {
  const yMax = Math.max(1, max);
  const ticks = yMax <= 1 ? [1, 0] : [yMax, Math.max(1, Math.round(yMax / 2)), 0];

  const highlightIndex = useMemo(() => {
    const today = buckets.findIndex((bucket) => bucket.isToday);
    return today >= 0 ? today : buckets.length - 1;
  }, [buckets]);

  const labelIndexes = useMemo(() => {
    if (buckets.length === 0) return new Set<number>();
    const step = Math.max(1, Math.ceil(buckets.length / 8));
    const indexes = new Set<number>();
    for (let index = 0; index < buckets.length; index += step) indexes.add(index);
    indexes.add(buckets.length - 1);
    return indexes;
  }, [buckets]);

  const first = buckets[0]?.date;
  const last = buckets[buckets.length - 1]?.date;
  const rangeLabel = first && last ? `${shortDay(first)} – ${shortDay(last)}` : 'sem dados no período';

  return (
    <Panel as="section" className="flex min-w-0 flex-col px-4 pb-3 pt-3.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[14px] font-semibold leading-5 text-ink">Novos leads por dia</h2>
          <p className="text-[13px] leading-[18px] text-ink-3">Data de criação · {rangeLabel}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-[13px] text-ink-2">
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2 rounded-[1px] bg-terra" aria-hidden />
            Hoje
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-2 rounded-[1px] bg-sage-2" aria-hidden />
            Dias anteriores
          </span>
        </div>
      </div>

      <div className="relative mt-3 flex" style={{ height: AREA_HEIGHT }}>
        {/* Eixo Y */}
        <div
          className="tabular flex w-[26px] shrink-0 flex-col justify-between pb-[22px] pt-1 text-right text-[11px] leading-none text-ink-3"
          aria-hidden
        >
          {ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {/* Linhas de grade */}
          <div
            className="absolute inset-x-0 top-1 pb-[22px]"
            style={{ bottom: X_AXIS_HEIGHT }}
            aria-hidden
          >
            <div className="flex h-full flex-col justify-between">
              {ticks.slice(0, -1).map((tick) => (
                <div key={tick} className="border-t border-dashed border-[#EAE6E0]" />
              ))}
              <div className="border-t border-line-strong" />
            </div>
          </div>

          {/* Barras */}
          <div
            className="absolute inset-x-0 top-1 flex items-end justify-between gap-1.5 px-0.5"
            style={{ bottom: X_AXIS_HEIGHT }}
          >
            {buckets.map((bucket, index) => {
              const isHighlight = index === highlightIndex;
              const heightPercent = bucket.count === 0 ? 0 : Math.max(4, (bucket.count / yMax) * 100);
              return (
                <div
                  key={bucket.date.toISOString()}
                  className="relative flex h-full w-full items-end"
                  title={`${shortDay(bucket.date)}: ${bucket.count} ${bucket.count === 1 ? 'lead' : 'leads'}`}
                >
                  <div
                    className={
                      isHighlight
                        ? 'w-full rounded-t-[2px] bg-terra'
                        : 'w-full rounded-t-[2px] bg-sage-2'
                    }
                    style={{ height: `${heightPercent}%` }}
                  />
                  {isHighlight && bucket.count > 0 ? (
                    <span className="tabular absolute -top-[22px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-[11px] font-medium leading-4 text-white">
                      {bucket.count} {bucket.count === 1 ? 'lead' : 'leads'}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Rótulos do eixo X */}
          <div
            className="tabular absolute inset-x-0 bottom-0 flex items-end justify-between text-[11px] leading-4 text-ink-3"
            style={{ height: X_AXIS_HEIGHT }}
            aria-hidden
          >
            {buckets.map((bucket, index) => (
              <span key={bucket.date.toISOString()} className={labelIndexes.has(index) ? '' : 'invisible'}>
                {shortDay(bucket.date)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
};
