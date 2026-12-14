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

function summarizeBucket(samples, changeThreshold, preserveChanges, dataType) {
  if (PEAK_PRESERVING_TYPES.has(dataType)) {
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

function downsampleSensorRows(rows, bucketSeconds, { preserveChanges = true } = {}) {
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
      bucket.dataType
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
