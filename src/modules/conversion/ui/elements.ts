import { getElement } from "../../../shared/ui/element.ts";

export function getConversionElements() {
  return {
    convertButton: getElement<HTMLButtonElement>("convert-button"),
    convertLabel:
      getElement<HTMLSpanElement>(
        "convert-button",
      ).querySelector<HTMLSpanElement>(".button-label")!,
  };
}

export type ConversionElements = ReturnType<typeof getConversionElements>;
