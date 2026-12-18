import QtQuick
import org.kde.kirigami as Kirigami

Kirigami.Icon {
    id: icon
    property string condition: ""
    property bool night: false
    readonly property var conditions: ({
        "sunny": ["clear", "Ясно"],
        "clear-night": ["clear-night", "Ясная ночь"],
        "partlycloudy": [night ? "few-clouds-night" : "few-clouds", "Переменная облачность"],
        "cloudy": ["overcast", "Облачно"],
        "rainy": ["showers-scattered", "Дождь"],
        "pouring": ["showers", "Ливень"],
        "snowy": ["snow", "Снег"],
        "snowy-rainy": ["snow-rain", "Снег с дождём"],
        "hail": ["hail", "Град"],
        "lightning": ["storm-day", "Гроза"],
        "lightning-rainy": ["showers-scattered-storm", "Гроза с дождём"],
        "fog": ["fog", "Туман"],
        "windy": ["windy", "Ветрено"],
        "windy-variant": ["clouds-wind", "Облачно, ветер"],
        "exceptional": ["severe-alert", "Опасная погода"]
    })
    readonly property var details: conditions[condition] || ["none-available", "Нет прогноза"]
    readonly property string description: details[1]
    source: "weather-" + details[0]
    fallback: "weather-none-available"
    Accessible.name: description
}
