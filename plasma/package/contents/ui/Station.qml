import QtQuick
import QtQuick.Effects

Rectangle {
    id: screen
    required property var frame
    property string status: ""
    signal refresh()
    color: "#030609"
    radius: Math.min(width, height) * 0.045
    Accessible.role: Accessible.Graphic
    Accessible.name: frame.wide ? qsTr("Outdoor %1 °C, indoor %2 °C").arg(frame.temperature ?? "—").arg(frame.indoor ?? "—") : status

    Image {
        id: display
        z: 1
        anchors.fill: parent
        anchors.margins: Math.min(parent.width, parent.height) * 0.032
        source: (width < height ? screen.frame.tall : screen.frame.wide) || ""
        sourceSize.width: Math.max(1, Math.round(width * Screen.devicePixelRatio))
        fillMode: Image.PreserveAspectFit
        cache: false
        smooth: true
    }
    MultiEffect {
        anchors.fill: display
        source: display
        blurEnabled: true
        blurMax: 20
        blur: 0.55
        opacity: 0.54
        z: 0
        visible: display.status === Image.Ready
    }
    Text {
        visible: !screen.frame.wide
        anchors.centerIn: parent
        width: parent.width * 0.9
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.Wrap
        textFormat: Text.PlainText
        color: "#e6f8ff"
        text: screen.status
    }
    TapHandler { onTapped: screen.refresh() }
}
