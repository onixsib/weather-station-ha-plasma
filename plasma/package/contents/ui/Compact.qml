import QtQuick
import QtQuick.Layouts
import QtQuick.Controls as Controls

MouseArea {
    id: mini
    required property var frame
    required property bool vertical
    property bool systemSkin: false
    implicitWidth: mini.vertical ? 42 : 106
    implicitHeight: mini.vertical ? 62 : 34
    Layout.minimumWidth: mini.vertical ? 0 : implicitWidth
    Layout.minimumHeight: mini.vertical ? implicitHeight : 0
    GridLayout {
        anchors.fill: parent
        visible: mini.systemSkin
        columns: mini.vertical ? 1 : 2
        columnSpacing: 4
        rowSpacing: 0
        WeatherIcon {
            Layout.alignment: Qt.AlignCenter
            Layout.preferredWidth: Math.min(26, parent.height)
            Layout.preferredHeight: Layout.preferredWidth
            condition: mini.frame.condition ?? ""
            night: mini.frame.weather?.night ?? false
        }
        Controls.Label {
            Layout.fillWidth: true
            Layout.fillHeight: true
            horizontalAlignment: Text.AlignHCenter
            verticalAlignment: Text.AlignVCenter
            font.pixelSize: 20
            minimumPixelSize: 9
            fontSizeMode: Text.Fit
            text: String(mini.frame.temperature ?? "—").replace(".", ",") + "°"
        }
    }
    Rectangle {
        visible: !mini.systemSkin
        anchors.fill: parent
        color: "#030609"
        radius: 5
        Image {
            anchors.fill: parent
            source: (mini.vertical ? mini.frame.vertical : mini.frame.horizontal) || ""
            fillMode: Image.PreserveAspectFit
            cache: false
        }
        Text {
            anchors.centerIn: parent
            visible: !mini.frame.wide
            text: "—"
            color: "#ffe600"
        }
    }
}
