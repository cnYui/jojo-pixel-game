// Q版完整关键帧，源于内置生图，时序与原动作一致。
window.P6_PARTY_MOTION = {
  "templateId": "stone-ocean-body-v1",
  "cell": {
    "width": 80,
    "height": 64
  },
  "columns": 8,
  "anchor": {
    "x": 38,
    "y": 59
  },
  "facing": {
    "source": "right",
    "mirrorAxis": "pivotX",
    "mirrorShiftX": true
  },
  "characters": {
    "ermes": {
      "label": "艾梅斯",
      "atlas": "ermes-atlas.png",
      "effects": "ermes-effects.png",
      "actions": [
        {
          "id": "idle",
          "label": "待机",
          "loop": true,
          "frames": [
            {
              "durationMs": 180,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 0
            },
            {
              "durationMs": 195,
              "pose": {
                "kind": "breath",
                "rebound": -1,
                "blink": false
              },
              "index": 1
            },
            {
              "durationMs": 80,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": true
              },
              "index": 2
            },
            {
              "durationMs": 245,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 3
            }
          ]
        },
        {
          "id": "walk",
          "label": "走路（待机朝向）",
          "loop": true,
          "frames": [
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  33,
                  58
                ],
                "farFoot": [
                  48,
                  58
                ],
                "walkSwing": -13
              },
              "event": "footstep",
              "contact": "farLeg",
              "index": 4
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  36,
                  57
                ],
                "farFoot": [
                  44,
                  58
                ],
                "walkSwing": -9,
                "drop": 1
              },
              "index": 5
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  40,
                  56
                ],
                "farFoot": [
                  41,
                  58
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 6
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  57
                ],
                "farFoot": [
                  37,
                  58
                ],
                "walkSwing": 9,
                "drop": -1
              },
              "index": 7
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  47,
                  58
                ],
                "farFoot": [
                  35,
                  58
                ],
                "walkSwing": 13
              },
              "event": "footstep",
              "contact": "nearLeg",
              "index": 8
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  58
                ],
                "farFoot": [
                  36,
                  57
                ],
                "walkSwing": 9,
                "drop": 1
              },
              "index": 9
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  41,
                  58
                ],
                "farFoot": [
                  40,
                  56
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 10
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  37,
                  58
                ],
                "farFoot": [
                  44,
                  57
                ],
                "walkSwing": -9,
                "drop": -1
              },
              "index": 11
            }
          ]
        },
        {
          "id": "dodge",
          "label": "闪避",
          "loop": false,
          "frames": [
            {
              "durationMs": 48,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 12
            },
            {
              "durationMs": 62,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "drop": 4,
                "farWrist": [
                  31,
                  42
                ],
                "nearWrist": [
                  47,
                  32
                ]
              },
              "index": 13
            },
            {
              "durationMs": 52,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -3,
                "drop": 7,
                "farWrist": [
                  31,
                  46
                ],
                "nearWrist": [
                  49,
                  37
                ]
              },
              "event": "dodge-start",
              "shiftX": -5,
              "effectId": "dodge-trail",
              "index": 14
            },
            {
              "durationMs": 65,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  35,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -4,
                "drop": 7,
                "farWrist": [
                  27,
                  48
                ],
                "nearWrist": [
                  53,
                  40
                ]
              },
              "shiftX": -11,
              "effectId": "dodge-trail",
              "index": 15
            },
            {
              "durationMs": 75,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  31,
                  58
                ],
                "nearFoot": [
                  51,
                  58
                ],
                "lean": -2,
                "drop": 4,
                "nearWrist": [
                  49,
                  44
                ]
              },
              "event": "dodge-end",
              "shiftX": -13,
              "index": 16
            },
            {
              "durationMs": 105,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "shiftX": -13,
              "index": 17
            }
          ]
        }
      ],
      "idle": "ermes-idle.png",
      "source": "chibi/raw/ermes.png"
    },
    "ff": {
      "label": "F・F",
      "atlas": "ff-atlas.png",
      "effects": "ff-effects.png",
      "actions": [
        {
          "id": "idle",
          "label": "待机",
          "loop": true,
          "frames": [
            {
              "durationMs": 180,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 0
            },
            {
              "durationMs": 195,
              "pose": {
                "kind": "breath",
                "rebound": -1,
                "blink": false
              },
              "index": 1
            },
            {
              "durationMs": 80,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": true
              },
              "index": 2
            },
            {
              "durationMs": 245,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 3
            }
          ]
        },
        {
          "id": "walk",
          "label": "走路（待机朝向）",
          "loop": true,
          "frames": [
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  33,
                  58
                ],
                "farFoot": [
                  48,
                  58
                ],
                "walkSwing": -13
              },
              "event": "footstep",
              "contact": "farLeg",
              "index": 4
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  36,
                  57
                ],
                "farFoot": [
                  44,
                  58
                ],
                "walkSwing": -9,
                "drop": 1
              },
              "index": 5
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  40,
                  56
                ],
                "farFoot": [
                  41,
                  58
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 6
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  57
                ],
                "farFoot": [
                  37,
                  58
                ],
                "walkSwing": 9,
                "drop": -1
              },
              "index": 7
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  47,
                  58
                ],
                "farFoot": [
                  35,
                  58
                ],
                "walkSwing": 13
              },
              "event": "footstep",
              "contact": "nearLeg",
              "index": 8
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  58
                ],
                "farFoot": [
                  36,
                  57
                ],
                "walkSwing": 9,
                "drop": 1
              },
              "index": 9
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  41,
                  58
                ],
                "farFoot": [
                  40,
                  56
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 10
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  37,
                  58
                ],
                "farFoot": [
                  44,
                  57
                ],
                "walkSwing": -9,
                "drop": -1
              },
              "index": 11
            }
          ]
        },
        {
          "id": "dodge",
          "label": "闪避",
          "loop": false,
          "frames": [
            {
              "durationMs": 48,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 12
            },
            {
              "durationMs": 62,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "drop": 4,
                "farWrist": [
                  31,
                  42
                ],
                "nearWrist": [
                  47,
                  32
                ]
              },
              "index": 13
            },
            {
              "durationMs": 52,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -3,
                "drop": 7,
                "farWrist": [
                  31,
                  46
                ],
                "nearWrist": [
                  49,
                  37
                ]
              },
              "event": "dodge-start",
              "shiftX": -5,
              "effectId": "dodge-trail",
              "index": 14
            },
            {
              "durationMs": 65,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  35,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -4,
                "drop": 7,
                "farWrist": [
                  27,
                  48
                ],
                "nearWrist": [
                  53,
                  40
                ]
              },
              "shiftX": -11,
              "effectId": "dodge-trail",
              "index": 15
            },
            {
              "durationMs": 75,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  31,
                  58
                ],
                "nearFoot": [
                  51,
                  58
                ],
                "lean": -2,
                "drop": 4,
                "nearWrist": [
                  49,
                  44
                ]
              },
              "event": "dodge-end",
              "shiftX": -13,
              "index": 16
            },
            {
              "durationMs": 105,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "shiftX": -13,
              "index": 17
            }
          ]
        }
      ],
      "idle": "ff-idle.png",
      "source": "chibi/raw/ff.png"
    },
    "weather": {
      "label": "天气预报",
      "atlas": "weather-atlas.png",
      "effects": "weather-effects.png",
      "actions": [
        {
          "id": "idle",
          "label": "待机",
          "loop": true,
          "frames": [
            {
              "durationMs": 180,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 0
            },
            {
              "durationMs": 195,
              "pose": {
                "kind": "breath",
                "rebound": -1,
                "blink": false
              },
              "index": 1
            },
            {
              "durationMs": 80,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": true
              },
              "index": 2
            },
            {
              "durationMs": 245,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 3
            }
          ]
        },
        {
          "id": "walk",
          "label": "走路（待机朝向）",
          "loop": true,
          "frames": [
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  33,
                  58
                ],
                "farFoot": [
                  48,
                  58
                ],
                "walkSwing": -13
              },
              "event": "footstep",
              "contact": "farLeg",
              "index": 4
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  36,
                  57
                ],
                "farFoot": [
                  44,
                  58
                ],
                "walkSwing": -9,
                "drop": 1
              },
              "index": 5
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  40,
                  56
                ],
                "farFoot": [
                  41,
                  58
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 6
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  57
                ],
                "farFoot": [
                  37,
                  58
                ],
                "walkSwing": 9,
                "drop": -1
              },
              "index": 7
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  47,
                  58
                ],
                "farFoot": [
                  35,
                  58
                ],
                "walkSwing": 13
              },
              "event": "footstep",
              "contact": "nearLeg",
              "index": 8
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  58
                ],
                "farFoot": [
                  36,
                  57
                ],
                "walkSwing": 9,
                "drop": 1
              },
              "index": 9
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  41,
                  58
                ],
                "farFoot": [
                  40,
                  56
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 10
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  37,
                  58
                ],
                "farFoot": [
                  44,
                  57
                ],
                "walkSwing": -9,
                "drop": -1
              },
              "index": 11
            }
          ]
        },
        {
          "id": "dodge",
          "label": "闪避",
          "loop": false,
          "frames": [
            {
              "durationMs": 48,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 12
            },
            {
              "durationMs": 62,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "drop": 4,
                "farWrist": [
                  31,
                  42
                ],
                "nearWrist": [
                  47,
                  32
                ]
              },
              "index": 13
            },
            {
              "durationMs": 52,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -3,
                "drop": 7,
                "farWrist": [
                  31,
                  46
                ],
                "nearWrist": [
                  49,
                  37
                ]
              },
              "event": "dodge-start",
              "shiftX": -5,
              "effectId": "dodge-trail",
              "index": 14
            },
            {
              "durationMs": 65,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  35,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -4,
                "drop": 7,
                "farWrist": [
                  27,
                  48
                ],
                "nearWrist": [
                  53,
                  40
                ]
              },
              "shiftX": -11,
              "effectId": "dodge-trail",
              "index": 15
            },
            {
              "durationMs": 75,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  31,
                  58
                ],
                "nearFoot": [
                  51,
                  58
                ],
                "lean": -2,
                "drop": 4,
                "nearWrist": [
                  49,
                  44
                ]
              },
              "event": "dodge-end",
              "shiftX": -13,
              "index": 16
            },
            {
              "durationMs": 105,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "shiftX": -13,
              "index": 17
            }
          ]
        }
      ],
      "idle": "weather-idle.png",
      "source": "chibi/raw/weather.png"
    },
    "anasui": {
      "label": "安娜苏",
      "atlas": "anasui-atlas.png",
      "effects": "anasui-effects.png",
      "actions": [
        {
          "id": "idle",
          "label": "待机",
          "loop": true,
          "frames": [
            {
              "durationMs": 180,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 0
            },
            {
              "durationMs": 195,
              "pose": {
                "kind": "breath",
                "rebound": -1,
                "blink": false
              },
              "index": 1
            },
            {
              "durationMs": 80,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": true
              },
              "index": 2
            },
            {
              "durationMs": 245,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 3
            }
          ]
        },
        {
          "id": "walk",
          "label": "走路（待机朝向）",
          "loop": true,
          "frames": [
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  33,
                  58
                ],
                "farFoot": [
                  48,
                  58
                ],
                "walkSwing": -13
              },
              "event": "footstep",
              "contact": "farLeg",
              "index": 4
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  36,
                  57
                ],
                "farFoot": [
                  44,
                  58
                ],
                "walkSwing": -9,
                "drop": 1
              },
              "index": 5
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  40,
                  56
                ],
                "farFoot": [
                  41,
                  58
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 6
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  57
                ],
                "farFoot": [
                  37,
                  58
                ],
                "walkSwing": 9,
                "drop": -1
              },
              "index": 7
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  47,
                  58
                ],
                "farFoot": [
                  35,
                  58
                ],
                "walkSwing": 13
              },
              "event": "footstep",
              "contact": "nearLeg",
              "index": 8
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  58
                ],
                "farFoot": [
                  36,
                  57
                ],
                "walkSwing": 9,
                "drop": 1
              },
              "index": 9
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  41,
                  58
                ],
                "farFoot": [
                  40,
                  56
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 10
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  37,
                  58
                ],
                "farFoot": [
                  44,
                  57
                ],
                "walkSwing": -9,
                "drop": -1
              },
              "index": 11
            }
          ]
        },
        {
          "id": "dodge",
          "label": "闪避",
          "loop": false,
          "frames": [
            {
              "durationMs": 48,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 12
            },
            {
              "durationMs": 62,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "drop": 4,
                "farWrist": [
                  31,
                  42
                ],
                "nearWrist": [
                  47,
                  32
                ]
              },
              "index": 13
            },
            {
              "durationMs": 52,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -3,
                "drop": 7,
                "farWrist": [
                  31,
                  46
                ],
                "nearWrist": [
                  49,
                  37
                ]
              },
              "event": "dodge-start",
              "shiftX": -5,
              "effectId": "dodge-trail",
              "index": 14
            },
            {
              "durationMs": 65,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  35,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -4,
                "drop": 7,
                "farWrist": [
                  27,
                  48
                ],
                "nearWrist": [
                  53,
                  40
                ]
              },
              "shiftX": -11,
              "effectId": "dodge-trail",
              "index": 15
            },
            {
              "durationMs": 75,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  31,
                  58
                ],
                "nearFoot": [
                  51,
                  58
                ],
                "lean": -2,
                "drop": 4,
                "nearWrist": [
                  49,
                  44
                ]
              },
              "event": "dodge-end",
              "shiftX": -13,
              "index": 16
            },
            {
              "durationMs": 105,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "shiftX": -13,
              "index": 17
            }
          ]
        }
      ],
      "idle": "anasui-idle.png",
      "source": "chibi/raw/anasui.png"
    },
    "jotaro": {
      "label": "空条承太郎",
      "atlas": "jotaro-atlas.png",
      "effects": "jotaro-effects.png",
      "actions": [
        {
          "id": "idle",
          "label": "待机",
          "loop": true,
          "frames": [
            {
              "durationMs": 180,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 0
            },
            {
              "durationMs": 195,
              "pose": {
                "kind": "breath",
                "rebound": -1,
                "blink": false
              },
              "index": 1
            },
            {
              "durationMs": 80,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": true
              },
              "index": 2
            },
            {
              "durationMs": 245,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 3
            }
          ]
        },
        {
          "id": "walk",
          "label": "走路（待机朝向）",
          "loop": true,
          "frames": [
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  33,
                  58
                ],
                "farFoot": [
                  48,
                  58
                ],
                "walkSwing": -13
              },
              "event": "footstep",
              "contact": "farLeg",
              "index": 4
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  36,
                  57
                ],
                "farFoot": [
                  44,
                  58
                ],
                "walkSwing": -9,
                "drop": 1
              },
              "index": 5
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  40,
                  56
                ],
                "farFoot": [
                  41,
                  58
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 6
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  57
                ],
                "farFoot": [
                  37,
                  58
                ],
                "walkSwing": 9,
                "drop": -1
              },
              "index": 7
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  47,
                  58
                ],
                "farFoot": [
                  35,
                  58
                ],
                "walkSwing": 13
              },
              "event": "footstep",
              "contact": "nearLeg",
              "index": 8
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  58
                ],
                "farFoot": [
                  36,
                  57
                ],
                "walkSwing": 9,
                "drop": 1
              },
              "index": 9
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  41,
                  58
                ],
                "farFoot": [
                  40,
                  56
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 10
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  37,
                  58
                ],
                "farFoot": [
                  44,
                  57
                ],
                "walkSwing": -9,
                "drop": -1
              },
              "index": 11
            }
          ]
        },
        {
          "id": "dodge",
          "label": "闪避",
          "loop": false,
          "frames": [
            {
              "durationMs": 48,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 12
            },
            {
              "durationMs": 62,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "drop": 4,
                "farWrist": [
                  31,
                  42
                ],
                "nearWrist": [
                  47,
                  32
                ]
              },
              "index": 13
            },
            {
              "durationMs": 52,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -3,
                "drop": 7,
                "farWrist": [
                  31,
                  46
                ],
                "nearWrist": [
                  49,
                  37
                ]
              },
              "event": "dodge-start",
              "shiftX": -5,
              "effectId": "dodge-trail",
              "index": 14
            },
            {
              "durationMs": 65,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  35,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -4,
                "drop": 7,
                "farWrist": [
                  27,
                  48
                ],
                "nearWrist": [
                  53,
                  40
                ]
              },
              "shiftX": -11,
              "effectId": "dodge-trail",
              "index": 15
            },
            {
              "durationMs": 75,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  31,
                  58
                ],
                "nearFoot": [
                  51,
                  58
                ],
                "lean": -2,
                "drop": 4,
                "nearWrist": [
                  49,
                  44
                ]
              },
              "event": "dodge-end",
              "shiftX": -13,
              "index": 16
            },
            {
              "durationMs": 105,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "shiftX": -13,
              "index": 17
            }
          ]
        }
      ],
      "idle": "jotaro-idle.png",
      "source": "chibi/raw/jotaro.png"
    },
    "emporio": {
      "label": "安波里欧",
      "atlas": "emporio-atlas.png",
      "effects": "emporio-effects.png",
      "actions": [
        {
          "id": "idle",
          "label": "待机",
          "loop": true,
          "frames": [
            {
              "durationMs": 180,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 0
            },
            {
              "durationMs": 195,
              "pose": {
                "kind": "breath",
                "rebound": -1,
                "blink": false
              },
              "index": 1
            },
            {
              "durationMs": 80,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": true
              },
              "index": 2
            },
            {
              "durationMs": 245,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 3
            }
          ]
        },
        {
          "id": "walk",
          "label": "走路（待机朝向）",
          "loop": true,
          "frames": [
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  33,
                  58
                ],
                "farFoot": [
                  48,
                  58
                ],
                "walkSwing": -13
              },
              "event": "footstep",
              "contact": "farLeg",
              "index": 4
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  36,
                  57
                ],
                "farFoot": [
                  44,
                  58
                ],
                "walkSwing": -9,
                "drop": 1
              },
              "index": 5
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  40,
                  56
                ],
                "farFoot": [
                  41,
                  58
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 6
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  57
                ],
                "farFoot": [
                  37,
                  58
                ],
                "walkSwing": 9,
                "drop": -1
              },
              "index": 7
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  47,
                  58
                ],
                "farFoot": [
                  35,
                  58
                ],
                "walkSwing": 13
              },
              "event": "footstep",
              "contact": "nearLeg",
              "index": 8
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  58
                ],
                "farFoot": [
                  36,
                  57
                ],
                "walkSwing": 9,
                "drop": 1
              },
              "index": 9
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  41,
                  58
                ],
                "farFoot": [
                  40,
                  56
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 10
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  37,
                  58
                ],
                "farFoot": [
                  44,
                  57
                ],
                "walkSwing": -9,
                "drop": -1
              },
              "index": 11
            }
          ]
        },
        {
          "id": "dodge",
          "label": "闪避",
          "loop": false,
          "frames": [
            {
              "durationMs": 48,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 12
            },
            {
              "durationMs": 62,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "drop": 4,
                "farWrist": [
                  31,
                  42
                ],
                "nearWrist": [
                  47,
                  32
                ]
              },
              "index": 13
            },
            {
              "durationMs": 52,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -3,
                "drop": 7,
                "farWrist": [
                  31,
                  46
                ],
                "nearWrist": [
                  49,
                  37
                ]
              },
              "event": "dodge-start",
              "shiftX": -5,
              "effectId": "dodge-trail",
              "index": 14
            },
            {
              "durationMs": 65,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  35,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -4,
                "drop": 7,
                "farWrist": [
                  27,
                  48
                ],
                "nearWrist": [
                  53,
                  40
                ]
              },
              "shiftX": -11,
              "effectId": "dodge-trail",
              "index": 15
            },
            {
              "durationMs": 75,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  31,
                  58
                ],
                "nearFoot": [
                  51,
                  58
                ],
                "lean": -2,
                "drop": 4,
                "nearWrist": [
                  49,
                  44
                ]
              },
              "event": "dodge-end",
              "shiftX": -13,
              "index": 16
            },
            {
              "durationMs": 105,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "shiftX": -13,
              "index": 17
            }
          ]
        }
      ],
      "idle": "emporio-idle.png",
      "source": "chibi/raw/emporio.png"
    },
    "jolyne": {
      "label": "空条徐伦",
      "actions": [
        {
          "id": "idle",
          "label": "待机",
          "loop": true,
          "frames": [
            {
              "durationMs": 180,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 0
            },
            {
              "durationMs": 195,
              "pose": {
                "kind": "breath",
                "rebound": -1,
                "blink": false
              },
              "index": 1
            },
            {
              "durationMs": 80,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": true
              },
              "index": 2
            },
            {
              "durationMs": 245,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 3
            }
          ]
        },
        {
          "id": "walk",
          "label": "走路（待机朝向）",
          "loop": true,
          "frames": [
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  33,
                  58
                ],
                "farFoot": [
                  48,
                  58
                ],
                "walkSwing": -13
              },
              "event": "footstep",
              "contact": "farLeg",
              "index": 4
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  36,
                  57
                ],
                "farFoot": [
                  44,
                  58
                ],
                "walkSwing": -9,
                "drop": 1
              },
              "index": 5
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  40,
                  56
                ],
                "farFoot": [
                  41,
                  58
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 6
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  57
                ],
                "farFoot": [
                  37,
                  58
                ],
                "walkSwing": 9,
                "drop": -1
              },
              "index": 7
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  47,
                  58
                ],
                "farFoot": [
                  35,
                  58
                ],
                "walkSwing": 13
              },
              "event": "footstep",
              "contact": "nearLeg",
              "index": 8
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  44,
                  58
                ],
                "farFoot": [
                  36,
                  57
                ],
                "walkSwing": 9,
                "drop": 1
              },
              "index": 9
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  41,
                  58
                ],
                "farFoot": [
                  40,
                  56
                ],
                "walkSwing": 0,
                "drop": 1
              },
              "index": 10
            },
            {
              "durationMs": 70,
              "pose": {
                "kind": "rig",
                "nearFoot": [
                  37,
                  58
                ],
                "farFoot": [
                  44,
                  57
                ],
                "walkSwing": -9,
                "drop": -1
              },
              "index": 11
            }
          ]
        },
        {
          "id": "dodge",
          "label": "闪避",
          "loop": false,
          "frames": [
            {
              "durationMs": 48,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "index": 12
            },
            {
              "durationMs": 62,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "drop": 4,
                "farWrist": [
                  31,
                  42
                ],
                "nearWrist": [
                  47,
                  32
                ]
              },
              "index": 13
            },
            {
              "durationMs": 52,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  29,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -3,
                "drop": 7,
                "farWrist": [
                  31,
                  46
                ],
                "nearWrist": [
                  49,
                  37
                ]
              },
              "event": "dodge-start",
              "shiftX": -5,
              "effectId": "dodge-trail",
              "index": 14
            },
            {
              "durationMs": 65,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  35,
                  58
                ],
                "nearFoot": [
                  53,
                  58
                ],
                "lean": -4,
                "drop": 7,
                "farWrist": [
                  27,
                  48
                ],
                "nearWrist": [
                  53,
                  40
                ]
              },
              "shiftX": -11,
              "effectId": "dodge-trail",
              "index": 15
            },
            {
              "durationMs": 75,
              "pose": {
                "kind": "rig",
                "farFoot": [
                  31,
                  58
                ],
                "nearFoot": [
                  51,
                  58
                ],
                "lean": -2,
                "drop": 4,
                "nearWrist": [
                  49,
                  44
                ]
              },
              "event": "dodge-end",
              "shiftX": -13,
              "index": 16
            },
            {
              "durationMs": 105,
              "pose": {
                "kind": "breath",
                "rebound": 0,
                "blink": false
              },
              "shiftX": -13,
              "index": 17
            }
          ]
        }
      ],
      "atlas": "../jolyne-motion/atlas.png",
      "effects": "../jolyne-motion/effects.png",
      "combat": "../jolyne-motion/jolyne-combat.png",
      "idleFrame": 0
    }
  }
};
