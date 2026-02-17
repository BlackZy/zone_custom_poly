fx_version 'cerulean'
game 'gta5'

lua54 'yes'

author 'BlackZy'
description 'Carte NUI avec zone en forme de polygone'
version '1.0.0'

ui_page 'html/index.html'

files {
    'html/index.html',
    'html/app.js',
    'html/map.png',
    'html/styles.css'
}

shared_script 'config.lua'
shared_script '@ox_lib/init.lua'

client_script 'client.lua'

server_script {
    'server.lua'
}

client_export 'AddPolygonOnMap'
client_export 'RemovePolygonFromMap'
client_export 'SetPolygonVisibility'
