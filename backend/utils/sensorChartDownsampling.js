const SENSOR_CHANGE_THRESHOLDS = {
  temperature: 5,
  humidity: 10,
  pressure: 5,
  light: 100,
  smoke: 10,
  gas: 10,
  co: 5,
  co2: 50,
  voltage: 10,
  current: 1,
  power: 100,
  motion: 1,
  soil_moisture: 10,
  uv_index: 2,
  water_level: 10
};

function getChangeThreshold(dataType) {
  return SENSOR_CHANGE_THRESHOLDS[dataType] ?? 5;
}

function addToCluster(cluster, sample) {
  cluster.valueSum += sample.dataValue * sample.sampleCount;
  cluster.timeSum += sample.timestamp * sample.sampleCount;
  cluster.sampleCount += sample.sampleCount;
}

function mergeClusters(target, source) {
  target.valueSum += source.valueSum;
  target.timeSum += source.timeSum;
  target.sampleCount += source.sampleCount;
}

function clusterMean(cluster) {
  return cluster.valueSum / cluster.sampleCount;
}

function summarizePeakBucket(samples, dataType) {
  const changeThreshold = getChangeThreshold(dataType);
  const positiveSamples = samples.filter((sample) => sample.dataValue > 0);
  if (positiveSamples.length === 0) {
    const zeroAverage = { valueSum: 0, timeSum: 0, sampleCount: 0 };
    samples.forEach((sample) => addToCluster(zeroAverage, sample));
    return [{
      dataValue: 0,
      receivedAt: zeroAverage.timeSum / zeroAverage.sampleCount,
      sampleCount: zeroAverage.sampleCount,
      clusterIndex: 0,
      changeThreshold
    }];
  }

  const peak = positiveSamples.reduce((highest, sample) =>
    sample.dataValue > highest.dataValue ? sample : highest
  );
  return [{
    dataValue: peak.dataValue,
    receivedAt: peak.timestamp,
    sampleCount: positiveSamples.reduce((sum, sample) => sum + sample.sampleCount, 0),
    clusterIndex: 0,
    changeThreshold
  }];
}

// Gas và smoke là các chỉ số có thể tăng vọt rồi giảm ngay, nên mỗi bucket chỉ
// giữ DUY NHẤT một điểm là giá trị đỉnh để không làm mất sự kiện vượt ngưỡng.
const PEAK_PRESERVING_TYPES = new Set(["gas", "smoke"]);

function makeGasSummary(dataValue, timestamp, sampleCount, clusterIndex, changeThreshold) {
  return { dataValue, receivedAt: timestamp, sampleCount, clusterIndex, changeThreshold };
}

// Tổng hợp 1 bucket cho gas/smoke theo 7 tình huống (bảng phương pháp xử lý):
//  - Không khí ổn định        -> Average            (giảm dao động nhỏ)
//  - Có một mẫu nhiễu         -> Median             (giảm ảnh hưởng ngoại lệ)
//  - Khí tăng dần / giảm dần  -> giữ dữ liệu gốc    (điểm đầu-cuối, thể hiện xu hướng)
//  - Khí tăng đột ngột        -> Maximum            (giữ lại đỉnh)
//  - Khí tăng rồi giảm        -> dữ liệu gốc + Max  (đỉnh + đầu gần nhất, không mất sự kiện)
//  - Khí duy trì mức cao      -> Average + Maximum  (theo dõi mức duy trì và đỉnh)
// Mỗi bucket chỉ xuất 1-2 điểm để biểu đồ vừa gọn vừa không bỏ sót sự kiện.
function summarizeGasBucket(samples, changeThreshold) {
  const count = samples.length;
  if (count === 1) {
    return [makeGasSummary(samples[0].dataValue, samples[0].timestamp, samples[0].sampleCount, 0, changeThreshold)];
  }

  const values = samples.map((sample) => sample.dataValue);
  let max = -Infinity;
  let min = Infinity;
  let sum = 0;
  for (const value of values) {
    if (value > max) max = value;
    if (value < min) min = value;
    sum += value;
  }

  const sampleCountTotal = samples.reduce((total, sample) => total + sample.sampleCount, 0);
  const firstSample = samples[0];
  const lastSample = samples[count - 1];
  const startTime = firstSample.timestamp;
  const endTime = lastSample.timestamp;
  const middleTime = (startTime + endTime) / 2;

  const mean = sum / count;
  const sortedValues = [...values].sort((left, right) => left - right);
  const spread = max - min;
  const firstValue = values[0];
  const lastValue = values[count - 1];
  const peakIndex = values.indexOf(max);

  // 1. Không khí ổn định (biên độ nhỏ) -> Average
  if (spread <= changeThreshold) {
    return [makeGasSummary(mean, middleTime, sampleCountTotal, 0, changeThreshold)];
  }

  const secondMax = sortedValues[count - 2];
  // Mot gia tri vuot troi han phan con lai (cac mau khac deu gan nhau).
  const isolatedJump = max - secondMax > changeThreshold && secondMax - min <= changeThreshold;
  const interiorPeak = peakIndex > 0 && peakIndex < count - 1;
  const endsLowerThanPeak = firstValue < max - changeThreshold && lastValue < max - changeThreshold;

  // 2. Giữ đỉnh đơn lẻ trên biểu đồ; không thay bằng median vì sẽ làm mất
  // các lần tăng gas/khói ngắn khi các mẫu nền xung quanh bằng 0.
  if (isolatedJump && interiorPeak) {
    const peakSample = samples[peakIndex];
    return [makeGasSummary(
      peakSample.dataValue,
      peakSample.timestamp,
      peakSample.sampleCount,
      0,
      changeThreshold
    )];
  }

  // 4. Khí tăng ĐỘT NGỘT (đỉnh nằm ở mẫu cuối, phần còn lại phẳng thấp) -> Maximum
  if (isolatedJump && peakIndex === count - 1) {
    return [makeGasSummary(max, lastSample.timestamp, lastSample.sampleCount, 0, changeThreshold)];
  }

  // 5. Khí tăng rồi giảm (đỉnh nằm giữa, hai đầu đều thấp) -> giữ đỉnh + đầu gần hơn
  if (interiorPeak && endsLowerThanPeak) {
    const peakSample = samples[peakIndex];
    const tailSample = peakIndex >= count / 2 ? lastSample : firstSample;
    const points = peakIndex >= count / 2
      ? [
          makeGasSummary(peakSample.dataValue, peakSample.timestamp, peakSample.sampleCount, 0, changeThreshold),
          makeGasSummary(tailSample.dataValue, tailSample.timestamp, tailSample.sampleCount, 1, changeThreshold)
        ]
      : [
          makeGasSummary(tailSample.dataValue, tailSample.timestamp, tailSample.sampleCount, 0, changeThreshold),
          makeGasSummary(peakSample.dataValue, peakSample.timestamp, peakSample.sampleCount, 1, changeThreshold)
        ];
    return points.sort((left, right) => left.receivedAt - right.receivedAt);
  }

  const rising = lastValue > firstValue + changeThreshold;
  const falling = lastValue < firstValue - changeThreshold;

  // 6. Khí duy trì ở mức cao (mọi mẫu đều cao, gần nhau) -> Average + Maximum
  const sustainedHigh = min >= max * 0.5;
  if (sustainedHigh) {
    return [
      makeGasSummary(mean, middleTime, sampleCountTotal, 0, changeThreshold),
      makeGasSummary(max, samples[peakIndex].timestamp, samples[peakIndex].sampleCount, 1, changeThreshold)
    ];
  }

  // 3/7. Khí tăng dần hoặc giảm dần -> giữ dữ liệu gốc (điểm đầu-cuối, thể hiện xu hướng)
  if (rising || falling) {
    return [
      makeGasSummary(firstValue, startTime, firstSample.sampleCount, 0, changeThreshold),
      makeGasSummary(lastValue, endTime, lastSample.sampleCount, 1, changeThreshold)
    ];
  }

  // Còn lại (không rõ xu hướng) -> Maximum để không mất đỉnh.
  return [makeGasSummary(max, samples[peakIndex].timestamp, samples[peakIndex].sampleCount, 0, changeThreshold)];
}

function summarizeBucket(samples, changeThreshold, preserveChanges, dataType, smartGas) {
  if (PEAK_PRESERVING_TYPES.has(dataType)) {
    if (smartGas) {
      return summarizeGasBucket(samples, changeThreshold);
    }
    return summarizePeakBucket(samples, dataType);
  }
  if (!preserveChanges) {
    const average = { valueSum: 0, timeSum: 0, sampleCount: 0 };
    samples.forEach((sample) => addToCluster(average, sample));
    return [{
      dataValue: clusterMean(average),
      receivedAt: average.timeSum / average.sampleCount,
      sampleCount: average.sampleCount,
      clusterIndex: 0,
      changeThreshold
    }];
  }

  const clusters = [];
  let current = null;
  let pending = [];

  const createCluster = (clusterSamples) => {
    const cluster = { valueSum: 0, timeSum: 0, sampleCount: 0 };
    clusterSamples.forEach((sample) => addToCluster(cluster, sample));
    return cluster;
  };

  for (const sample of samples) {
    if (!current) {
      current = createCluster([sample]);
      clusters.push(current);
      continue;
    }

    if (pending.length === 0) {
      if (Math.abs(sample.dataValue - clusterMean(current)) <= changeThreshold) {
        addToCluster(current, sample);
      } else {
        pending.push(sample);
      }
      continue;
    }

    const pendingCluster = createCluster(pending);
    if (Math.abs(sample.dataValue - clusterMean(pendingCluster)) <= changeThreshold) {
      pending.push(sample);
      if (pending.length >= 2) {
        const confirmedCluster = createCluster(pending);
        pending = [];
        if (clusters.length < 2) {
          clusters.push(confirmedCluster);
          current = confirmedCluster;
        } else {
          const closestCluster = clusters.reduce((closest, cluster) =>
            Math.abs(clusterMean(cluster) - clusterMean(confirmedCluster)) <
              Math.abs(clusterMean(closest) - clusterMean(confirmedCluster))
              ? cluster
              : closest
          );
          mergeClusters(closestCluster, confirmedCluster);
          current = closestCluster;
        }
      }
      continue;
    }

    if (Math.abs(sample.dataValue - clusterMean(current)) <= changeThreshold) {
      pending = [];
      addToCluster(current, sample);
    } else {
      pending = [sample];
    }
  }

  return clusters
    .map((cluster, clusterIndex) => ({
      dataValue: clusterMean(cluster),
      receivedAt: cluster.timeSum / cluster.sampleCount,
      sampleCount: cluster.sampleCount,
      clusterIndex,
      changeThreshold
    }))
    .sort((left, right) => left.receivedAt - right.receivedAt);
}

function downsampleSensorRows(rows, bucketSeconds, { preserveChanges = true, smartGas = false } = {}) {
  const bucketGroups = new Map();
  for (const row of rows) {
    const deviceId = String(row.deviceId);
    const dataType = row.dataType;
    const timestamp = Number(row.timestamp);
    const dataValue = Number(row.dataValue);
    const sampleCount = Number(row.sampleCount);
    if (!Number.isFinite(timestamp) || !Number.isFinite(dataValue) || !Number.isFinite(sampleCount) || sampleCount < 1) {
      continue;
    }

    const bucketId = Math.floor(timestamp / bucketSeconds);
    const key = `${deviceId}:${dataType}:${bucketId}`;
    if (!bucketGroups.has(key)) {
      bucketGroups.set(key, {
        deviceId: row.deviceId,
        dataType,
        unit: row.unit,
        bucketId,
        samples: []
      });
    }
    bucketGroups.get(key).samples.push({ timestamp, dataValue, sampleCount });
  }

  return [...bucketGroups.values()].flatMap((bucket) => {
    bucket.samples.sort((left, right) => left.timestamp - right.timestamp);
    return summarizeBucket(
      bucket.samples,
      getChangeThreshold(bucket.dataType),
      preserveChanges,
      bucket.dataType,
      smartGas
    ).map((summary) => ({
      deviceId: bucket.deviceId,
      dataType: bucket.dataType,
      unit: bucket.unit,
      dataValue: summary.dataValue,
      receivedAt: new Date(summary.receivedAt * 1000),
      bucketId: bucket.bucketId,
      clusterIndex: summary.clusterIndex,
      sampleCount: summary.sampleCount,
      changeThreshold: summary.changeThreshold
    }));
  }).sort((left, right) =>
    String(left.deviceId).localeCompare(String(right.deviceId)) ||
    left.receivedAt - right.receivedAt
  );
}

module.exports = {
  getChangeThreshold,
  downsampleSensorRows
};
