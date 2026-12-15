const { downsampleSensorRows } = require("../utils/sensorChartDownsampling");

function createRows(values, { dataType = "temperature", sampleCounts = [] } = {}) {
  return values.map((dataValue, index) => ({
    deviceId: 1,
    dataType,
    unit: "°C",
    timestamp: 1_000 + index * 30,
    dataValue,
    sampleCount: sampleCounts[index] || 1
  }));
}

describe("sensor chart downsampling", () => {
  test("combines stable readings into one representative point", () => {
    const points = downsampleSensorRows(createRows([30, 31, 32]), 300);

    expect(points).toHaveLength(1);
    expect(points[0].dataValue).toBeCloseTo(31);
    expect(points[0].sampleCount).toBe(3);
    expect(points[0].clusterIndex).toBe(0);
  });

  test("keeps a sustained large change as a second point", () => {
    const points = downsampleSensorRows(createRows([30, 30, 50, 51, 52]), 300);

    expect(points).toHaveLength(2);
    expect(points.map(point => point.dataValue)).toEqual([30, 51]);
    expect(points.map(point => point.clusterIndex)).toEqual([0, 1]);
  });

  test("returns exactly one average point per minute even across a large change", () => {
    const rows = createRows([30, 50, 52]).map((row, index) => ({
      ...row,
      timestamp: 1_020 + index * 10
    }));
    const points = downsampleSensorRows(rows, 60, { preserveChanges: false });

    expect(points).toHaveLength(1);
    expect(points[0].dataValue).toBeCloseTo(44);
    expect(points[0].sampleCount).toBe(3);
    expect(points[0].clusterIndex).toBe(0);
  });

  test("discards an isolated spike instead of distorting the stable average", () => {
    const points = downsampleSensorRows(createRows([30, 31, 52, 30, 30]), 300);

    expect(points).toHaveLength(1);
    expect(points[0].dataValue).toBeCloseTo(30.25);
  });

  test("weights pre-aggregated readings by their original sample count", () => {
    const points = downsampleSensorRows(createRows([10, 14], {
      sampleCounts: [2, 1]
    }), 300);

    expect(points).toHaveLength(1);
    expect(points[0].dataValue).toBeCloseTo(34 / 3);
    expect(points[0].sampleCount).toBe(3);
  });

  test("keeps stable gas zero readings at zero instead of spreading averages", () => {
    const points = downsampleSensorRows(createRows([0, 0, 0], {
      dataType: "gas",
      sampleCounts: [2, 3, 4]
    }), 300);

    expect(points).toHaveLength(1);
    expect(points[0].dataValue).toBe(0);
    expect(points[0].sampleCount).toBe(9);
  });

  test("uses the gas peak instead of averaging positive ADC readings with zero baseline", () => {
    const points = downsampleSensorRows(createRows([0, 120, 0, 180, 0], {
      dataType: "gas",
      sampleCounts: [5, 1, 5, 1, 5]
    }), 300);

    expect(points).toHaveLength(1);
    expect(points[0].dataValue).toBe(180);
  });

  test("keeps the smoke peak so a transient spike is not averaged away", () => {
    const points = downsampleSensorRows(createRows([120, 125, 600, 130, 120], {
      dataType: "smoke",
      sampleCounts: [2, 2, 1, 2, 2]
    }), 300);

    expect(points).toHaveLength(1);
    expect(points[0].dataValue).toBe(600);
    expect(points[0].sampleCount).toBe(9);
  });

  test("keeps the smoke baseline at zero when there is no reading above zero", () => {
    const points = downsampleSensorRows(createRows([0, 0, 0], {
      dataType: "smoke",
      sampleCounts: [2, 3, 4]
    }), 300);

    expect(points).toHaveLength(1);
    expect(points[0].dataValue).toBe(0);
    expect(points[0].sampleCount).toBe(9);
  });

  test.each(["gas", "smoke"])("preserves a brief %s peak in long-range charts", (dataType) => {
    const points = downsampleSensorRows(createRows([0, 0, 30, 0, 0], {
      dataType
    }), 300, { smartGas: true });

    expect(points).toHaveLength(1);
    expect(points[0].dataValue).toBe(30);
    expect(points[0].receivedAt).toEqual(new Date(1_060_000));
  });
});
