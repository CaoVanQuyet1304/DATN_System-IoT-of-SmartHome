/*
 * AIR-01: Arduino Nano Air Quality Monitor
 * Bếp - Cảm biến khí gas (MQ-2, MQ-7)
 */

#include <SoftwareSerial.h>

// Analog pins for gas sensors
#define MQ2_PIN A0    // LPG, Methane, CO
#define MQ7_PIN A1    // Carbon Monoxide

// Calibration values
const float MQ2_RL = 10;      // Load resistance
const float MQ2_RO = 10000;   // Sensor resistance in clean air
const float MQ7_RL = 10;
const float MQ7_RO = 10000;

// Moving average buffer
const int bufferSize = 10;
float mq2_buffer[bufferSize] = {0};
float mq7_buffer[bufferSize] = {0};
int bufferIndex = 0;

void setup() {
  Serial.begin(9600);
  Serial.println("\nAIR-01 Air Quality Monitor Starting...");
  delay(2000);
  
  // Preheat sensors
  Serial.println("Preheating sensors for 60 seconds...");
  for (int i = 0; i < 6; i++) {
    readSensors();
    delay(10000);
    Serial.print(".");
  }
  Serial.println("\nSensors ready!");
}

void loop() {
  readSensors();
  publishData();
  delay(5000); // Read every 5 seconds
}

void readSensors() {
  float mq2_adc = analogRead(MQ2_PIN);
  float mq7_adc = analogRead(MQ7_PIN);
  
  // Convert ADC to voltage (Arduino uses 5V reference)
  float mq2_volt = (mq2_adc / 1023) * 5.0;
  float mq7_volt = (mq7_adc / 1023) * 5.0;
  
  // Calculate sensor resistances
  float mq2_rs = MQ2_RL * (5.0 - mq2_volt) / mq2_volt;
  float mq7_rs = MQ7_RL * (5.0 - mq7_volt) / mq7_volt;
  
  // Calculate PPM
  float mq2_ppm = calculatePPM(mq2_rs, MQ2_RO, 4.0);  // LPG slope
  float mq7_ppm = calculatePPM(mq7_rs, MQ7_RO, 4.0);  // CO slope
  
  // Store in buffer for moving average
  mq2_buffer[bufferIndex] = mq2_ppm;
  mq7_buffer[bufferIndex] = mq7_ppm;
  bufferIndex = (bufferIndex + 1) % bufferSize;
  
  // Display raw values
  Serial.print("MQ-2 ADC: ");
  Serial.print(mq2_adc);
  Serial.print(" | MQ-7 ADC: ");
  Serial.println(mq7_adc);
}

float calculatePPM(float rs, float ro, float m) {
  // PPM = 10^((log10(RS/RO) - intercept) / slope)
  // Simplified: PPM = (RS/RO)^(1/slope) * PPM0
  float ratio = rs / ro;
  return pow(ratio, -1.0/m) * 116.6020 - 115.1;
}

float getMovingAverage(float* buffer) {
  float sum = 0;
  for (int i = 0; i < bufferSize; i++) {
    sum += buffer[i];
  }
  return sum / bufferSize;
}

void publishData() {
  float mq2_avg = getMovingAverage(mq2_buffer);
  float mq7_avg = getMovingAverage(mq7_buffer);
  
  // Send via Serial (in real system, would send via MQTT)
  Serial.print("MQ-2 (Gas): ");
  Serial.print(mq2_avg, 2);
  Serial.print(" ppm | MQ-7 (CO): ");
  Serial.print(mq7_avg, 2);
  Serial.println(" ppm");
  
  // Alert thresholds
  if (mq2_avg > 1000) {
    Serial.println("⚠️ ALERT: High gas concentration!");
  }
  if (mq7_avg > 100) {
    Serial.println("⚠️ ALERT: High CO concentration!");
  }
}
