import QtQuick 2.9
import Lomiri.Components 1.3
import Lomiri.Content 1.3
import QtWebEngine 1.7

MainView {
    id: root
    applicationName: "berestagram.grigorylushov"
    width: units.gu(45); height: units.gu(75)
    anchorToKeyboard: true
    property var request: null
    property var transfer: null

    WebEngineView {
        anchors.fill: parent
        zoomFactor: units.gu(1) / 8
        profile: WebEngineProfile { storageName: "berestagram"; offTheRecord: false }
        url: "https://berestagram.great-site.net/api.php?action=me"
        userScripts: [ WebEngineScript {
            sourceUrl: Qt.resolvedUrl("client.js")
            injectionPoint: WebEngineScript.DocumentReady
            worldId: WebEngineScript.MainWorld
        } ]
        onFileDialogRequested: { request.accepted = true; root.request = request; picker.visible = true }
    }
    ContentPeerPicker {
        id: picker
        visible: false
        contentType: ContentType.All
        handler: ContentHandler.Source
        onPeerSelected: {
            peer.selectionType = ContentTransfer.Single
            root.transfer = peer.request()
            picker.visible = false
        }
        onCancelPressed: { root.request.dialogReject(); picker.visible = false }
    }
    Connections {
        target: root.transfer
        onStateChanged: {
            if (root.transfer.state === ContentTransfer.Charged)
                root.request.dialogAccept([String(root.transfer.items[0].url).replace("file://", "")])
        }
    }
}
