"""Constants for the vtherm_smartpi integration."""

from __future__ import annotations

from enum import Enum

DOMAIN = "vtherm_smartpi"
NAME = "Versatile Thermostat SmartPI"

CONF_TARGET_VTHERM = "target_vtherm_unique_id"
CONF_PROP_FUNCTION = "proportional_function"
CONF_MINIMAL_ACTIVATION_DELAY = "minimal_activation_delay"
CONF_MINIMAL_DEACTIVATION_DELAY = "minimal_deactivation_delay"
CONF_SMART_PI_DEADBAND = "smart_pi_deadband"
CONF_SMART_PI_HYSTERESIS_ON = "smart_pi_hysteresis_on"
CONF_SMART_PI_HYSTERESIS_OFF = "smart_pi_hysteresis_off"
CONF_SMART_PI_DEBUG = "smart_pi_debug"
# Speed of the integral inside the deadband, in % of its speed outside (smartpi/controller.py)
CONF_SMART_PI_DEADBAND_INTEGRAL = "smart_pi_deadband_integral"
# Proportional term inside the deadband, on the square root of the deadband integral speed (smartpi/deadband_output.py)
CONF_SMART_PI_DEADBAND_PROPORTIONAL = "smart_pi_deadband_proportional"
CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE = "smart_pi_allow_pwm_cycle_force"
CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION = "smart_pi_enable_valve_linearization"
CONF_SMART_PI_MIN_VALVE = "smart_pi_min_valve"
CONF_SMART_PI_KNEE_VALVE = "smart_pi_knee_valve"
CONF_SMART_PI_MAX_VALVE = "smart_pi_max_valve"
CONF_SMART_PI_LEARNING_START = "smart_pi_learning_start"
# Valve output sequencing in the stable phase (smartpi/valve_sequencer.py): off, hold, dither or pwm
CONF_SMART_PI_VALVE_SEQUENCING = "smart_pi_valve_sequencing"
# Mid-cycle recompute rule of the valve sequencing: step or strict
CONF_SMART_PI_VALVE_SEQUENCING_RECOMPUTE = "smart_pi_valve_sequencing_recompute"
# Experimental: the room history and the room model (smartpi/room_history/, smartpi/room_model/), observation only
CONF_SMART_PI_ROOM_MODEL = "smart_pi_room_model"
# Optional per-thermostat entities (binary_sensor or input_boolean) that block the learning (smartpi/learning_block.py)
CONF_SMART_PI_DISTURBANCE_ENTITY = "smart_pi_disturbance_entity"
CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY = "smart_pi_heating_unavailable_entity"
LEARNING_BLOCK_ENTITY_KEYS = (CONF_SMART_PI_DISTURBANCE_ENTITY, CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY)
# Hot-water heating with a heating curve (smartpi/water_curve.py): option, emitter type, water-temperature sensor
CONF_SMART_PI_WATER_CURVE = "smart_pi_water_curve"
CONF_SMART_PI_WATER_EMITTER = "smart_pi_water_emitter"
CONF_SMART_PI_WATER_USE_SENSOR = "smart_pi_water_use_sensor"
CONF_SMART_PI_WATER_SENSOR = "smart_pi_water_sensor"
WATER_EMITTER_RADIATOR = "radiator"
WATER_EMITTER_FLOOR = "floor"
WATER_EMITTERS = (WATER_EMITTER_RADIATOR, WATER_EMITTER_FLOOR)
DEFAULT_WATER_CURVE = False
DEFAULT_WATER_EMITTER = WATER_EMITTER_RADIATOR
DEFAULT_WATER_USE_SENSOR = False

DEFAULT_MINIMAL_ACTIVATION_DELAY = 0
DEFAULT_MINIMAL_DEACTIVATION_DELAY = 0
DEFAULT_SMART_PI_DEADBAND = 0.05
DEFAULT_SMART_PI_HYSTERESIS_ON = 0.3
DEFAULT_SMART_PI_HYSTERESIS_OFF = 0.5
DEFAULT_SMART_PI_DEBUG = False
DEFAULT_SMART_PI_DEADBAND_INTEGRAL = 25
DEFAULT_SMART_PI_DEADBAND_PROPORTIONAL = False
DEFAULT_SMART_PI_ALLOW_PWM_CYCLE_FORCE = False
DEFAULT_ENABLE_VALVE_LINEARIZATION = False
DEFAULT_MIN_VALVE = 7.0
DEFAULT_KNEE_VALVE = 15.0
DEFAULT_MAX_VALVE = 100.0
LEARNING_START_BOOTSTRAP = "bootstrap"
LEARNING_START_DIRECT = "direct"
LEARNING_STARTS = (LEARNING_START_BOOTSTRAP, LEARNING_START_DIRECT)
DEFAULT_LEARNING_START = LEARNING_START_BOOTSTRAP
DEFAULT_ROOM_MODEL = False
VALVE_SEQUENCING_OFF = "off"
VALVE_SEQUENCING_HOLD = "hold"
VALVE_SEQUENCING_DITHER = "dither"
VALVE_SEQUENCING_PWM = "pwm"
VALVE_SEQUENCING_MODES = (
    VALVE_SEQUENCING_OFF,
    VALVE_SEQUENCING_HOLD,
    VALVE_SEQUENCING_DITHER,
    VALVE_SEQUENCING_PWM,
)
DEFAULT_VALVE_SEQUENCING = VALVE_SEQUENCING_OFF
VALVE_RECOMPUTE_STEP = "step"
VALVE_RECOMPUTE_STRICT = "strict"
VALVE_RECOMPUTE_MODES = (VALVE_RECOMPUTE_STEP, VALVE_RECOMPUTE_STRICT)
DEFAULT_VALVE_SEQUENCING_RECOMPUTE = VALVE_RECOMPUTE_STEP

DEFAULT_OPTIONS: dict[str, float | bool | int | str] = {
    CONF_MINIMAL_ACTIVATION_DELAY: DEFAULT_MINIMAL_ACTIVATION_DELAY,
    CONF_MINIMAL_DEACTIVATION_DELAY: DEFAULT_MINIMAL_DEACTIVATION_DELAY,
    CONF_SMART_PI_DEADBAND: DEFAULT_SMART_PI_DEADBAND,
    CONF_SMART_PI_HYSTERESIS_ON: DEFAULT_SMART_PI_HYSTERESIS_ON,
    CONF_SMART_PI_HYSTERESIS_OFF: DEFAULT_SMART_PI_HYSTERESIS_OFF,
    CONF_SMART_PI_DEADBAND_INTEGRAL: DEFAULT_SMART_PI_DEADBAND_INTEGRAL,
    CONF_SMART_PI_DEADBAND_PROPORTIONAL: DEFAULT_SMART_PI_DEADBAND_PROPORTIONAL,
    CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE: DEFAULT_SMART_PI_ALLOW_PWM_CYCLE_FORCE,
    CONF_SMART_PI_DEBUG: DEFAULT_SMART_PI_DEBUG,
    CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION: DEFAULT_ENABLE_VALVE_LINEARIZATION,
    CONF_SMART_PI_MIN_VALVE: DEFAULT_MIN_VALVE,
    CONF_SMART_PI_KNEE_VALVE: DEFAULT_KNEE_VALVE,
    CONF_SMART_PI_MAX_VALVE: DEFAULT_MAX_VALVE,
    CONF_SMART_PI_LEARNING_START: DEFAULT_LEARNING_START,
    CONF_SMART_PI_ROOM_MODEL: DEFAULT_ROOM_MODEL,
    CONF_SMART_PI_VALVE_SEQUENCING: DEFAULT_VALVE_SEQUENCING,
    CONF_SMART_PI_VALVE_SEQUENCING_RECOMPUTE: DEFAULT_VALVE_SEQUENCING_RECOMPUTE,
}

HVAC_OFF_REASON_WINDOW_DETECTION = "hvac_off_window_detection"
PROP_FUNCTION_SMART_PI = "smartpi"

SIGNAL_SMARTPI_TARGET_UPDATED = "vtherm_smartpi_target_updated"
DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX = "smartpi_diag"


def diag_update_signal(unique_id: str) -> str:
    """Return the dispatcher signal refreshing the diagnostic sensors of a VTherm."""
    return f"smartpi_diag_update_{unique_id}"


SERVICE_RESET_SMARTPI_LEARNING = "reset_smartpi_learning"
SERVICE_SET_SMARTPI_LEARNING = "set_smartpi_learning"
SERVICE_FORCE_SMARTPI_CALIBRATION = "force_smartpi_calibration"
SERVICE_RESET_SMARTPI_INTEGRAL = "reset_smartpi_integral"
ATTR_LEARNING_ENABLED = "learning_enabled"


class EventType(Enum):
    """Plugin events exposed by vtherm_smartpi."""

    SMART_PI_EVENT = "vtherm_smartpi_event"
