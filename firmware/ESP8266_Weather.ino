/*
 * ESP8266_Weather: Weather Station Monitor
 * WEATHER-01 - Trạm thời tiết ngoài trời
 * Sensors: BME280 (Temperature, Pressure, Humidity), UV Sensor
 */

#include <ESP8266WiFi.h>
#include <PubSubClient.h>
#include <Wire.h>
#include <Adafruit_BME280.h>

// WiFi credentials
const char* ssid = "Wokwi-GUEST";
const char* password = "";
const char* mqtt_server = "bdddc210.ala.asia-southeast1.emqxsl.com";
const int mqtt_port = 8883;
const char* mqtt_user = "cvquyet0103";
const char* mqtt_password = "123456";

// Pin definitions
#define SDA_PIN D4  // GPIO2
#define SCL_PIN D5  // GPIO14
#define UV_PIN A0   // Analog pin

// Sensor objects
Adafruit_BME280 bme;
WiFiClient espClient;
PubSubClient client(espClient);

// Data variables
float temperature = 0;
float pressure = 0;
float humidity = 0;
float uv_index = 0;
unsigned long lastPublish = 0;
const unsigned long publishInterval = 20000; // 20 seconds

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n\nStarting WEATHER-01 Weather Station...");

  // Initialize I2C for BME280
  Wire.begin(SDA_PIN, SCL_PIN);
  
  if (!bme.begin(0x77)) {
    Serial.println("BME280 not found!");
    while (1);
  }

  Serial.println("✓ BME280 initialized");

  // Connect to WiFi
  connectToWiFi();

  // MQTT setup
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(mqttCallback);

  Serial.println("Setup complete!");
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    connectToWiFi();
  }

  if (!client.connected()) {
    connectToMQTT();
  }
  client.loop();

  unsigned long now = millis();
  if (now - lastPublish >= publishInterval) {
    readSensors();
    publishData();
    lastPublish = now;
  }

  delay(100);
}

void connectToWiFi() {
  Serial.print("Connecting to WiFi: ");
  Serial.println(ssid);
  WiFi.begin(ssid, password);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✓ WiFi connected!");
  }
}

void connectToMQTT() {
  Serial.print("Connecting to MQTT... ");
  
  if (client.connect("ESP8266-Weather", mqtt_user, mqtt_password)) {
    Serial.println("connected");
    client.subscribe("iot/WEATHER-01/command");
  } else {
    Serial.print("failed, rc=");
    Serial.println(client.state());
  }
}

void readSensors() {
  // Read BME280
  temperature = bme.readTemperature();
  pressure = bme.readPressure() / 100.0F;  // Convert to hPa
  humidity = bme.readHumidity();

  // Read UV sensor (simplified)
  int uv_raw = analogRead(UV_PIN);
  uv_index = map(uv_raw, 0, 1023, 0, 15); // Map to 0-15 UV index

  // Display readings
  Serial.print("Temp: ");
  Serial.print(temperature);
  Serial.print("°C | Humidity: ");
  Serial.print(humidity);
  Serial.print("% | Pressure: ");
  Serial.print(pressure);
  Serial.print(" hPa | UV: ");
  Serial.println(uv_index);
}

void publishData() {
  String payload = "{";
  payload += "\"device_id\":\"WEATHER-01\",";
  payload += "\"temperature\":" + String(temperature, 2) + ",";
  payload += "\"pressure\":" + String(pressure, 2) + ",";
  payload += "\"humidity\":" + String(humidity, 2) + ",";
  payload += "\"uv_index\":" + String(uv_index, 1) + ",";
  payload += "\"timestamp\":" + String(millis());
  payload += "}";

  if (client.publish("iot/WEATHER-01/telemetry", payload.c_str())) {
    Serial.println("✓ Data published");
  } else {
    Serial.println("✗ Publish failed");
  }
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
  String command = "";
  for (int i = 0; i < length; i++) {
    command += (char)payload[i];
  }

  Serial.print("Command: ");
  Serial.println(command);

  if (command == "calibrate") {
    Serial.println("Calibrating sensors...");
    delay(2000);
    readSensors();
  }
}
