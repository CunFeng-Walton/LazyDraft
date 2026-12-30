export default function autoAnimate(element: Element): {
    readonly parent: Element;
    readonly enable: () => void;
    readonly disable: () => void;
    readonly isEnabled: () => boolean;
    readonly destroy: () => void;
};
