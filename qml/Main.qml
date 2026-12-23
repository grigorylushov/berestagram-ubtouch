import QtQuick 2.9
import Lomiri.Components 1.3
import QtWebEngine 1.7

MainView {
    applicationName: "berestagram.grigorylushov"
    width: units.gu(45); height: units.gu(75)
    anchorToKeyboard: true

    WebEngineView {
        anchors.fill: parent
        zoomFactor: units.gu(1) / 8
        profile: WebEngineProfile {
            storageName: "berestagram"
            offTheRecord: false
        }
        // сначала открываем сам сервер: так проходит проверка хостинга и запросы идут с того же адреса
        url: "https://berestagram.great-site.net/api.php?action=me"
        userScripts: [ WebEngineScript {
            sourceUrl: Qt.resolvedUrl("client.js")
            injectionPoint: WebEngineScript.DocumentReady
            worldId: WebEngineScript.MainWorld
        } ]
    }
}
