// src/memory.ts
export interface MemorySnapshot {
  rssMb: number;
  heapUsedMb: number;
  externalMb: number;
  arrayBuffersMb: number;
  peakRssMb: number;
}

const toMb = (bytes: number): number => Math.round((bytes / 1024 / 1024) * 10) / 10;

export function snapshot(): MemorySnapshot {
  const m = process.memoryUsage();
  return {
    rssMb: toMb(m.rss),
    heapUsedMb: toMb(m.heapUsed),
    externalMb: toMb(m.external),
    arrayBuffersMb: toMb(m.arrayBuffers),
    // maxRSS is reported in kilobytes and is the peak since the process started
    peakRssMb: toMb(process.resourceUsage().maxRSS * 1024),
  };
}

export function logMemory(label: string, limitMb?: number): MemorySnapshot {
  const s = snapshot();
  const usedPercent = limitMb ? Math.round((s.peakRssMb / limitMb) * 100) : undefined;
  console.log(JSON.stringify({ msg: 'memory', label, ...s, limitMb, usedPercent }));
  return s;
}

// Writes a metric in Embedded Metric Format (EMF) to stdout.
// CloudWatch automatically turns it into the MemoryUsedPercent metric.
export function publishMemoryMetric(functionName: string, limitMb: number): number {
  const percent = Math.round((snapshot().peakRssMb / limitMb) * 100);
  const emf = {
    _aws: {
      Timestamp: Date.now(),
      CloudWatchMetrics: [
        {
          Namespace: 'Library/Lambda',
          Dimensions: [['FunctionName']],
          Metrics: [{ Name: 'MemoryUsedPercent', Unit: 'Percent' }],
        },
      ],
    },
    FunctionName: functionName,
    MemoryUsedPercent: percent,
  };
  process.stdout.write(JSON.stringify(emf) + '\n');
  return percent;
}
