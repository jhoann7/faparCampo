# FaparCampo
App para registrar pontos de vegetação em campo e compará-los com o FAPAR do satélite (MODIS MCD15A2H).

## Tecnologias
React Native (Expo), React Navigation, Node.js, Express, SQLite e API do ORNL DAAC.

Recursos do aparelho: GPS, câmera, notificação local e armazenamento local.

## Como executar
Requisitos: Node.js 24 e Android Studio com um emulador aberto.

Backend:

    cd backend
    npm install
    npm start

App (em outro terminal, na raiz do projeto). Faça uma vez:

    npx create-expo-app@latest mobile --template blank
    cp app/App.js mobile/App.js
    cd mobile
    npx expo install @react-navigation/native @react-navigation/native-stack react-native-screens react-native-safe-area-context @react-native-async-storage/async-storage expo-location expo-image-picker expo-notifications

Depois:

    npx expo start

Pressione `a` para abrir no emulador. No emulador, defina a posição em "..." > Location.

## Limitações
- A foto fica no aparelho; o banco guarda só o caminho.
- O FAPAR é a média do período de 25/05 a 05/08/2025, em um pixel de 500 m.
- Sem login: versão acadêmica para uso local.
