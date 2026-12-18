import QtQuick
import QtQuick.Controls as Controls
import org.kde.kirigami as Kirigami

Item {
    id: view
    required property var weather
    property string status: ""
    signal refresh()

    readonly property bool narrow: width < height * 1.16
    readonly property real unit: Math.max(0.25, Math.min(width / (narrow ? 350 : 710), height / (narrow ? 600 : 366)))
    readonly property color ink: Kirigami.Theme.textColor
    readonly property color subdued: Qt.alpha(ink, 0.76)
    readonly property color accent: Qt.tint(ink, Qt.alpha(Kirigami.Theme.highlightColor, 0.58))

    function value(n, suffix = "") {
        return n == null ? "—" : String(n).replace("-", "−").replace(".", ",") + suffix
    }

    component Reading: Controls.Label {
        property real size: 16
        color: view.ink
        font.pixelSize: Math.round(size * view.unit)
        minimumPixelSize: Math.min(font.pixelSize, 9)
        fontSizeMode: Text.HorizontalFit
        verticalAlignment: Text.AlignVCenter
        textFormat: Text.PlainText
        maximumLineCount: 1
        elide: Text.ElideRight
    }

    component Rule: Rectangle {
        width: parent.width
        height: 1
        color: Qt.alpha(view.ink, 0.2)
    }

    Reading {
        anchors.centerIn: parent
        width: parent.width
        horizontalAlignment: Text.AlignHCenter
        visible: !view.weather
        text: view.status
    }

    Loader {
        anchors.fill: parent
        active: !!view.weather
        sourceComponent: Item {
            id: body
            readonly property var report: view.weather
            readonly property real columnWidth: width / (view.narrow ? 2 : 4)
            readonly property real headHeight: height * (view.narrow ? 0.235 : 0.35)
            readonly property real middleHeight: height * (view.narrow ? 0.27 : 0.232)
            readonly property string comfort: report?.station?.comfort ?? ""
            readonly property string batteries: report?.station?.batteryText ?? ""
            readonly property real statusHeight: comfort || batteries ? 32 * view.unit : 0
            readonly property real forecastHeight: height - headHeight - middleHeight - statusHeight

            Item {
                width: parent.width
                height: body.headHeight
                WeatherIcon {
                    id: currentIcon
                    anchors.verticalCenter: parent.verticalCenter
                    anchors.verticalCenterOffset: view.narrow ? -21 * view.unit : 0
                    width: (view.narrow ? 68 : 105) * view.unit
                    height: width
                    condition: body.report?.today.condition ?? ""
                    night: body.report?.night ?? false
                }
                Item {
                    anchors.left: currentIcon.right
                    anchors.leftMargin: 12 * view.unit
                    anchors.verticalCenter: currentIcon.verticalCenter
                    height: (view.narrow ? 86 : 116) * view.unit
                    width: parent.width - x - (view.narrow ? 0 : 240 * view.unit)
                    Reading {
                        width: parent.width
                        height: parent.height * 0.64
                        text: view.value(body.report?.outdoor.temperature, " °C")
                        size: view.narrow ? 48 : 68
                        font.weight: Font.Medium
                    }
                    Reading {
                        y: parent.height * 0.63
                        height: parent.height * 0.33
                        width: parent.width
                        size: view.narrow ? 16 : 19
                        color: view.subdued
                        text: currentIcon.description + "   ↑ " + view.value(body.report?.today.high, "°") +
                              "   ↓ " + view.value(body.report?.today.low, "°")
                    }
                }
                Reading {
                    anchors.right: parent.right
                    anchors.rightMargin: view.narrow ? 0 : 10 * view.unit
                    y: parent.height * (view.narrow ? 0.68 : 0.045)
                    height: parent.height * (view.narrow ? 0.29 : 0.58)
                    size: view.narrow ? 24 : 50
                    text: body.report?.time ?? ""
                }
                Reading {
                    x: view.narrow ? 0 : parent.width - width - 10 * view.unit
                    y: parent.height * (view.narrow ? 0.68 : 0.62)
                    height: parent.height * (view.narrow ? 0.29 : 0.24)
                    size: view.narrow ? 17 : 19
                    color: view.subdued
                    readonly property string date: body.report?.date ?? ""
                    text: date.charAt(0).toUpperCase() + date.slice(1)
                }
            }

            Rule { y: body.headHeight }
            Grid {
                y: body.headHeight
                columns: view.narrow ? 2 : 4
                Repeater {
                    model: [
                        ["Влажность", view.value(body.report?.outdoor.humidity, " %")],
                        ["Давление", view.value(body.report?.today.pressure, " мм рт. ст.")],
                        ["УФ-индекс", view.value(body.report?.today.uv)],
                        ["В комнате", view.value(body.report?.indoor.temperature," °C") + " · " + view.value(body.report?.indoor.humidity,"%")]
                    ]
                    delegate: Column {
                        required property var modelData
                        width: body.columnWidth
                        height: body.middleHeight / (view.narrow ? 2 : 1)
                        topPadding: height * 0.14
                        Reading {
                            anchors.horizontalCenter: parent.horizontalCenter
                            height: parent.height * 0.31
                            color: view.subdued
                            text: modelData[0]
                            size: 16
                        }
                        Reading {
                            width: parent.width
                            horizontalAlignment: Text.AlignHCenter
                            height: parent.height * 0.41
                            font.weight: Font.Medium
                            text: modelData[1]
                            size: 21
                        }
                    }
                }
            }

            Row {
                y: body.headHeight + body.middleHeight
                height: body.statusHeight
                anchors.horizontalCenter: parent.horizontalCenter
                spacing: (view.narrow ? 12 : 32) * view.unit
                Reading {
                    visible: !!body.comfort
                    height: parent.height
                    text: body.comfort
                    color: view.accent
                    font.weight: Font.DemiBold
                    size: view.narrow ? 15 : 17
                }
                Rectangle {
                    visible: !!body.batteries
                    anchors.verticalCenter: parent.verticalCenter
                    width: 18 * view.unit
                    height: 10 * view.unit
                    radius: 2 * view.unit
                    color: "transparent"
                    border.color: view.subdued
                    Rectangle {
                        anchors.left: parent.right
                        anchors.verticalCenter: parent.verticalCenter
                        width: 2 * view.unit
                        height: 4 * view.unit
                        color: view.subdued
                    }
                }
                Reading {
                    visible: !!body.batteries
                    height: parent.height
                    text: body.batteries
                    width: Math.min(implicitWidth, (view.narrow ? 207 : 425) * view.unit)
                    size: view.narrow ? 15 : 17
                }
            }

            Rule { y: body.headHeight + body.middleHeight + body.statusHeight }
            Grid {
                y: body.headHeight + body.middleHeight + body.statusHeight
                columns: view.narrow ? 2 : 4
                Repeater {
                    model: body.report?.forecast ?? []
                    delegate: Item {
                        required property var modelData
                        required property int index
                        height: body.forecastHeight / (view.narrow ? 2 : 1)
                        width: body.columnWidth
                        Rectangle {
                            visible: index % (view.narrow ? 2 : 4) !== 0
                            width: 1
                            height: parent.height * 0.74
                            anchors.verticalCenter: parent.verticalCenter
                            color: Qt.alpha(view.ink, 0.13)
                        }
                        Reading {
                            anchors.horizontalCenter: parent.horizontalCenter
                            y: parent.height * 0.045
                            height: parent.height * 0.19
                            text: modelData.weekday
                            color: view.accent
                            font.weight: Font.DemiBold
                            size: 18
                        }
                        WeatherIcon {
                            anchors.horizontalCenter: parent.horizontalCenter
                            y: parent.height * 0.245
                            width: Math.min(parent.height * 0.34, parent.width * 0.43)
                            height: width
                            condition: modelData.condition ?? ""
                        }
                        Row {
                            anchors.horizontalCenter: parent.horizontalCenter
                            y: parent.height * 0.58
                            spacing: 11 * view.unit
                            Reading {
                                size: 23
                                font.weight: Font.DemiBold
                                text: view.value(modelData.high, "°")
                            }
                            Reading {
                                size: 23
                                text: view.value(modelData.low, "°")
                                color: view.subdued
                            }
                        }
                        Reading {
                            anchors.horizontalCenter: parent.horizontalCenter
                            y: parent.height * 0.80
                            height: parent.height * 0.18
                            text: "УФ " + view.value(modelData.uv)
                            size: 15
                            color: view.subdued
                        }
                    }
                }
            }
        }
    }

    TapHandler { onTapped: view.refresh() }
}
