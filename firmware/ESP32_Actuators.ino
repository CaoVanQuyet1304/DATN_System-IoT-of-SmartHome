/*
 * ESP32_Actuators: Control Lights, Fans, Locks, IR
 * Điều khiển các thiết bị chuyên dụng - Đèn, Quạt, Khóa, Điều hòa
 */

#include <WiFi.h>
#include <PubSubClient.h>

const char* ssid = "Wokwi-GUEST";
const char* password = "";
const char* mqtt_server = "bdddc210.ala.asia-southeast1.emqxsl.com";
const int mqtt_port = 8883;

// Pin definitions
#define LIGHT_PWM_PIN 15        // PWM for LED brightness
#define FAN_RELAY_PIN 27        // Relay for fan control
#define LOCK_SOLENOID_PIN 26    // Solenoid lock control
#define IR_LED_PIN 25           // IR LED transmitter

WiFiClient espClient;
PubSubClient client(espClient);

// State variables
struct ActuatorState {
  int light_brightness;   // 0-255
  bool fan_enabled;
  bool lock_locked;
  bool ir_power;
  int ir_temperature;
} state = {0, false, true, false, 24};

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n\nStarting Actuators Controller...");

  // Setup pins
  pinMode(LIGHT_PWM_PIN, OUTPUT);
  pinMode(FAN_RELAY_PIN, OUTPUT);
  pinMode(LOCK_SOLENOID_PIN, OUTPUT);
  pinMode(IR_LED_PIN, OUTPUT);

  // Set initial states
  digitalWrite(FAN_RELAY_PIN, LOW);
  digitalWrite(LOCK_SOLENOID_PIN, HIGH);  // Lock on
  digitalWrite(IR_LED_PIN, LOW);

  // PWM setup for light
  ledcSetup(0, 1000, 8);  // Channel 0, 1kHz, 8-bit
  ledcAttachPin(LIGHT_PWM_PIN, 0);
  ledcWrite(0, 0);  // Start off

  // Connect WiFi and MQTT
  connectToWiFi();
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
  
  if (client.connect("ESP32-Actuators", "cvquyet0103", "123456")) {
    Serial.println("connected");
    
    // Subscribe to command topics
    client.subscribe("iot/LIGHT-01/command");
    client.subscribe("iot/FAN-01/command");
    client.subscribe("iot/LOCK-01/command");
    client.subscribe("iot/IR-01/command");
    
    publishStates();
  } else {
    Serial.print("failed, rc=");
    Serial.println(client.state());
  }
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
  String topicStr = String(topic);
  String message = "";
  
  for (int i = 0; i < length; i++) {
    message += (char)payload[i];
  }

  Serial.print("Command [");
  Serial.print(topic);
  Serial.print("]: ");
  Serial.println(message);

  // Parse and execute command
  if (topicStr.indexOf("LIGHT-01") != -1) {
    handleLightCommand(message);
  } else if (topicStr.indexOf("FAN-01") != -1) {
    handleFanCommand(message);
  } else if (topicStr.indexOf("LOCK-01") != -1) {
    handleLockCommand(message);
  } else if (topicStr.indexOf("IR-01") != -1) {
    handleIRCommand(message);
  }

  publishStates();
}

void handleLightCommand(String command) {
  if (command == "on") {
    state.light_brightness = 255;
    ledcWrite(0, 255);
    Serial.println("Light ON");
  } else if (command == "off") {
    state.light_brightness = 0;
    ledcWrite(0, 0);
    Serial.println("Light OFF");
  } else if (command.startsWith("brightness:")) {
    int brightness = command.substring(11).toInt();
    brightness = constrain(brightness, 0, 255);
    state.light_brightness = brightness;
    ledcWrite(0, brightness);
    Serial.print("Light brightness set to: ");
    Serial.println(brightness);
  }
}

void handleFanCommand(String command) {
  if (command == "on") {
    digitalWrite(FAN_RELAY_PIN, HIGH);
    state.fan_enabled = true;
    Serial.println("Fan ON");
  } else if (command == "off") {
    digitalWrite(FAN_RELAY_PIN, LOW);
    state.fan_enabled = false;
    Serial.println("Fan OFF");
  }
}

void handleLockCommand(String command) {
  if (command == "unlock") {
    digitalWrite(LOCK_SOLENOID_PIN, LOW);  // Unlock
    state.lock_locked = false;
    Serial.println("Door UNLOCKED");
    delay(5000); // Keep unlocked for 5 seconds
    digitalWrite(LOCK_SOLENOID_PIN, HIGH); // Lock again
    state.lock_locked = true;
    Serial.println("Door LOCKED again");
  } else if (command == "lock") {
    digitalWrite(LOCK_SOLENOID_PIN, HIGH);
    state.lock_locked = true;
    Serial.println("Door LOCKED");
  }
}

void handleIRCommand(String command) {
  if (command == "ac_on") {
    state.ir_power = true;
    sendIRSignal("AC_POWER_ON");
    Serial.println("AC Power ON");
  } else if (command == "ac_off") {
    state.ir_power = false;
    sendIRSignal("AC_POWER_OFF");
    Serial.println("AC Power OFF");
  } else if (command.startsWith("ac_temp:")) {
    int temp = command.substring(8).toInt();
    state.ir_temperature = constrain(temp, 16, 30);
    sendIRSignal("AC_TEMP_SET", state.ir_temperature);
    Serial.print("AC Temperature set to: ");
    Serial.println(state.ir_temperature);
  }
}

void sendIRSignal(String command, int param = 0) {
  // Simplified IR transmission simulation
  // In real implementation, use IRremote or similar library
  
  Serial.print("📡 Sending IR: ");
  Serial.println(command);

  // Pulse IR LED to simulate IR transmission
  for (int i = 0; i < 50; i++) {
    digitalWrite(IR_LED_PIN, HIGH);
    delayMicroseconds(10);
    digitalWrite(IR_LED_PIN, LOW);
    delayMicroseconds(10);
  }
}

void publishStates() {
  // Publish light state
  String lightPayload = "{\"brightness\":" + String(state.light_brightness) + "}";
  client.publish("iot/LIGHT-01/state", lightPayload.c_str());

  // Publish fan state
  String fanPayload = "{\"enabled\":" + String(state.fan_enabled ? "true" : "false") + "}";
  client.publish("iot/FAN-01/state", fanPayload.c_str());

  // Publish lock state
  String lockPayload = "{\"locked\":" + String(state.lock_locked ? "true" : "false") + "}";
  client.publish("iot/LOCK-01/state", lockPayload.c_str());

  // Publish IR state
  String irPayload = "{\"power\":" + String(state.ir_power ? "true" : "false") + 
                     ",\"temperature\":" + String(state.ir_temperature) + "}";
  client.publish("iot/IR-01/state", irPayload.c_str());
}
