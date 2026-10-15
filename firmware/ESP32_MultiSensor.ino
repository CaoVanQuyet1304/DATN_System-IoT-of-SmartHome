/*
 * MULTI-01: ESP32 Living Room Sensor Node
 * Cảm biến phòng khách - Nhiệt độ, Độ ẩm, Ánh sáng, Chuyển động
 * Kết nối: DHT22, BH1750, PIR Motion Sensor
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include "DHT.h"
#include <Wire.h>
#include <BH1750.h>

// WiFi credentials
const char* ssid = "Wokwi-GUEST";
const char* password = "";

// MQTT Broker
const char* mqtt_server = "bdddc210.ala.asia-southeast1.emqxsl.com";
const int mqtt_port = 8883;
const char* mqtt_user = "cvquyet0103";
const char* mqtt_password = "123456";
const char* device_id = "MULTI-01";

// Pin definitions
#define DHT_PIN 21
#define DHT_TYPE DHT22
#define PIR_PIN 19
#define SDA_PIN 22
#define SCL_PIN 23

// Sensor objects
DHT dht(DHT_PIN, DHT_TYPE);
BH1750 lightMeter;
WiFiClient espClient;
PubSubClient client(espClient);

// Variables
float temperature = 0;
float humidity = 0;
float lux = 0;
int motion = 0;
unsigned long lastPublish = 0;
const unsigned long publishInterval = 10000; // 10 seconds

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n\nStarting MULTI-01 Sensor Node...");

  // Initialize pins
  pinMode(PIR_PIN, INPUT);

  // Initialize DHT sensor
  dht.begin();
  delay(2000);

  // Initialize I2C and BH1750
  Wire.begin(SDA_PIN, SCL_PIN);
  if (!lightMeter.begin()) {
    Serial.println("BH1750 initialization failed!");
  }

  // Connect to WiFi
  connectToWiFi();

  // Setup MQTT
  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(mqttCallback);

  Serial.println("Setup complete!");
}

void loop() {
  // Reconnect WiFi if needed
  if (WiFi.status() != WL_CONNECTED) {
    connectToWiFi();
  }

  // Reconnect MQTT if needed
  if (!client.connected()) {
    connectToMQTT();
  }
  client.loop();

  // Read sensors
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
    Serial.println("\nWiFi connected!");
    Serial.print("IP address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\nFailed to connect to WiFi");
  }
}

void connectToMQTT() {
  Serial.print("Attempting MQTT connection... ");
  
  String clientId = "ESP32-";
  clientId += String(random(0xffff), HEX);

  if (client.connect(clientId.c_str(), mqtt_user, mqtt_password)) {
    Serial.println("connected");
    
    // Subscribe to command topic
    String subTopic = "iot/";
    subTopic += device_id;
    subTopic += "/command";
    client.subscribe(subTopic.c_str());
    
    // Publish online status
    String statusTopic = "iot/";
    statusTopic += device_id;
    statusTopic += "/status";
    client.publish(statusTopic.c_str(), "online");
  } else {
    Serial.print("failed, rc=");
    Serial.println(client.state());
  }
}

void readSensors() {
  // Read DHT22
  temperature = dht.readTemperature();
  humidity = dht.readHumidity();

  // Read LUX from BH1750
  lux = lightMeter.readLightLevel();

  // Read PIR
  motion = digitalRead(PIR_PIN);

  // Debug output
  Serial.print("Temp: ");
  Serial.print(temperature);
  Serial.print("°C | Humidity: ");
  Serial.print(humidity);
  Serial.print("% | Lux: ");
  Serial.print(lux);
  Serial.print(" | Motion: ");
  Serial.println(motion);
}

void publishData() {
  // Create JSON payload
  String payload = "{";
  payload += "\"device_id\":\"" + String(device_id) + "\",";
  payload += "\"temperature\":" + String(temperature, 2) + ",";
  payload += "\"humidity\":" + String(humidity, 2) + ",";
  payload += "\"lux\":" + String(lux, 2) + ",";
  payload += "\"motion\":" + String(motion) + ",";
  payload += "\"timestamp\":" + String(millis());
  payload += "}";

  // Publish to MQTT
  String topic = "iot/";
  topic += device_id;
  topic += "/telemetry";
  
  if (client.publish(topic.c_str(), payload.c_str())) {
    Serial.println("Data published successfully");
  } else {
    Serial.println("Failed to publish data");
  }
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
  Serial.print("Message arrived [");
  Serial.print(topic);
  Serial.print("] ");

  // Print payload
  for (int i = 0; i < length; i++) {
    Serial.print((char)payload[i]);
  }
  Serial.println();

  // Handle commands here
  String command = "";
  for (int i = 0; i < length; i++) {
    command += (char)payload[i];
  }

  if (command == "reset") {
    Serial.println("Resetting device...");
    delay(1000);
    ESP.restart();
  }
}
