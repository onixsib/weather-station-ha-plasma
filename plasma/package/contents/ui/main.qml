import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.plasma5support as Support

PlasmoidItem {
    id: root
    property var frame: ({})
    property string statusText: "Подключение к Home Assistant…"
    property double requested: 0
    property double received: 0
    readonly property bool vertical: Plasmoid.formFactor === PlasmaCore.Types.Vertical
    readonly property bool panel: vertical || Plasmoid.formFactor === PlasmaCore.Types.Horizontal
    readonly property string command: {
        const path = decodeURIComponent(Qt.resolvedUrl("../code/client.mjs").toString().replace(/^file:\/\//, ""))
        return "node '" + path.replace(/'/g, "'\\''") + "'"
    }

    preferredRepresentation: panel ? compactRepresentation : fullRepresentation
    readonly property bool systemSkin: Plasmoid.configuration.systemSkin
    Plasmoid.backgroundHints: systemSkin ? PlasmaCore.Types.StandardBackground : PlasmaCore.Types.NoBackground
    Plasmoid.contextualActions: [
        PlasmaCore.Action {
            text: root.systemSkin ? "Оформление: включить Classic" : "Оформление: как в KDE"
            icon.name: "preferences-desktop-theme"
            onTriggered: Plasmoid.configuration.systemSkin = !root.systemSkin
        }
    ]
    toolTipMainText: "Метеостанция"
    toolTipSubText: frame.wide ? "На улице " + (frame.temperature ?? "—") + " °C · " + (frame.humidity ?? "—") +
        " %\nВ комнате " + (frame.indoor ?? "—") + " °C" +
        (frame.weather?.station?.comfort ? " · " + frame.weather.station.comfort : "") +
        (frame.weather?.station?.batteryText ? "\nБатарейки  " + frame.weather.station.batteryText : "") : statusText

    function refresh() {
        if (source.connectedSources.length > 0) return
        requested = Date.now()
        source.connectSource(command)
    }

    Support.DataSource {
        id: source
        engine: "executable"
        connectedSources: []
        onNewData: (name, data) => {
            source.disconnectSource(name)
            let result
            try {
                result = JSON.parse(data.stdout)
            } catch (e) {
                result = {error:"runtime"}
            }
            const errors = {
                configuration: "Проверьте настройки в ~/.config/weather-station/station.json",
                credential: "Проверьте доступ к Home Assistant",
                permission: "Нет доступа к датчикам Home Assistant",
                runtime: "Для виджета нужен Node.js 22 или новее"
            }
            root.statusText = errors[result.error] || "Нет связи с Home Assistant. Нажмите для повтора."
            root.frame = result
            root.received = Date.now()
        }
    }

    Component.onCompleted: refresh()
    Timer {
        interval: 1000
        repeat: true
        running: true
        onTriggered: {
            const now = Date.now()
            // Avoid displaying an old reading after suspend or a clock change.
            if (root.received && (now - root.received > 80000 || now < root.received)) {
                root.frame = {}
                root.statusText = "Обновление данных…"
                root.received = 0
            }
            if (Math.floor(now / 60000) !== Math.floor(root.requested / 60000)) root.refresh()
        }
    }

    fullRepresentation: Loader {
        Layout.minimumWidth: 250
        Layout.minimumHeight: 140
        Layout.preferredWidth: 760
        Layout.preferredHeight: 412
        sourceComponent: root.systemSkin ? nativeView : classicView
        Component {
            id: nativeView
            SystemStation {
                weather: root.frame.weather ?? null
                status: root.statusText
                onRefresh: root.refresh()
            }
        }
        Component {
            id: classicView
            Station {
                frame: root.frame
                status: root.statusText
                onRefresh: root.refresh()
            }
        }
    }

    compactRepresentation: Compact {
        frame: root.frame
        vertical: root.vertical
        systemSkin: root.systemSkin
        onClicked: root.expanded = !root.expanded
    }
}
