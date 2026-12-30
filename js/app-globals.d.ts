/// <reference types="dom-speech-recognition" />

interface DocumentPictureInPictureOptions {
	width?: number;
	height?: number;
	disallowReturnToOpener?: boolean;
}

interface DocumentPictureInPicture {
	requestWindow(options?: DocumentPictureInPictureOptions): Promise<Window>;
}

declare const documentPictureInPicture: DocumentPictureInPicture;

interface Window {
	SpeechRecognition?: typeof SpeechRecognition;
	webkitSpeechRecognition?: typeof SpeechRecognition;
	documentPictureInPicture?: DocumentPictureInPicture;
	toggleDictation?: () => void;
	updateVoiceLang?: (language: string, persist?: boolean) => void;
}
