
const SERVER_URL = "https://script.google.com/macros/s/AKfycby9nsEiSwa6ZmjmqpTbBQdvsEmQaAZ3j_DytSvlwbuSwpYO0MAClD3ZGvUV3OczkkqOKg/exec";

const video = document.getElementById("camera");
const canvas = document.getElementById("canvas");
const captureButton = document.getElementById("capture");
const restartButton = document.getElementById("restart");
const statusText = document.getElementById("status");
const resultText = document.getElementById("result");

let stream = null;
let isProcessing = false;

// 한국어 음성 안내
function speak(text) {
    if (!("speechSynthesis" in window)) return;

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(text);

    speech.lang = "ko-KR";
    speech.rate = 0.95;
    speech.pitch = 1;
    speech.volume = 1;

    window.speechSynthesis.speak(speech);
}

// 카메라 실행
async function startCamera() {
    captureButton.disabled = true;
    restartButton.hidden = true;

    try {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }

        stream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: "environment" },
                width: { ideal: 1920 },
                height: { ideal: 1080 }
            },
            audio: false
        });

        video.srcObject = stream;
        await video.play();

        statusText.textContent = "카메라 작동 중";
        captureButton.disabled = false;

    } catch (error) {
        statusText.textContent = "카메라 연결 실패";
        restartButton.hidden = false;

        speak("카메라 권한을 확인해 주세요.");

        console.error(error);
    }
}

// 사진 촬영 및 번호 인식
async function recognizeBus() {
    if (isProcessing) return;

    if (!video.videoWidth || !video.videoHeight) {
        speak("카메라가 준비되지 않았습니다.");
        return;
    }

    isProcessing = true;
    captureButton.disabled = true;
    captureButton.textContent = "분석 중";
    statusText.textContent = "버스 번호 분석 중";
    resultText.textContent = "--";

    if (navigator.vibrate) {
        navigator.vibrate(100);
    }

    speak("사진을 촬영했습니다. 버스 번호를 확인 중입니다.");

    const controller = new AbortController();

    const timeout = setTimeout(() => {
        controller.abort();
    }, 180000);

    try {
        // 현재 카메라 화면을 사진으로 변환
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const context = canvas.getContext("2d");

        context.drawImage(
            video,
            0,
            0,
            canvas.width,
            canvas.height
        );

        const image = canvas
            .toDataURL("image/jpeg", 0.92)
            .split(",")[1];

        // Google Apps Script로 사진 전송
        const response = await fetch(SERVER_URL, {
            method: "POST",
            headers: {
                "Content-Type": "text/plain;charset=UTF-8"
            },
            body: JSON.stringify({
                image: image
            }),
            signal: controller.signal
        });

        if (!response.ok) {
            throw new Error("서버 연결 실패");
        }

        const data = await response.json();

        if (data.success && data.number) {
            resultText.textContent = data.number + "번";
            statusText.textContent = "버스 번호 인식 완료";

            speak(data.number + "번 버스로 인식했습니다.");

            if (navigator.vibrate) {
                navigator.vibrate([100, 100, 100]);
            }

        } else {
            resultText.textContent = "--";
            statusText.textContent =
                data.message || "번호 인식 실패";

            speak("버스 번호를 확인하지 못했습니다. 다시 촬영해 주세요.");
        }

    } catch (error) {
        statusText.textContent = "서버 연결 오류";
        resultText.textContent = "--";

        speak("서버 연결에 실패했습니다. 다시 시도해 주세요.");

        console.error(error);

    } finally {
        clearTimeout(timeout);

        isProcessing = false;
        captureButton.disabled = false;
        captureButton.textContent = "버스 번호 인식";
    }
}

captureButton.addEventListener("click", recognizeBus);
restartButton.addEventListener("click", startCamera);

window.addEventListener("pagehide", () => {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
});

// 웹 접속 시 카메라 자동 실행
startCamera();
