const { largeInHermes } = require("./hermes");

const colourKeys =
  "color|backgroundColor|borderColor|borderTopColor|borderRightColor|borderBottomColor|borderLeftColor|tintColor|shadowColor|textDecorationColor|overlayColor";

const colourMessage = "Colours come from @slowpaper/ui: use usePalette() or a tone on <Type> and <Rule>.";
const typeMessage = "Type comes from @slowpaper/ui: use <Type role> instead of setting fonts or sizes by hand.";

/** For code in apps/: colours, fonts and type sizes may only come from @slowpaper/ui. */
module.exports = [
  {
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: `Property[key.name=/^(${colourKeys})$/][value.type='Literal'][value.value!='transparent']`,
          message: colourMessage,
        },
        {
          selector: `JSXAttribute[name.name=/^(${colourKeys})$/][value.type='Literal']`,
          message: colourMessage,
        },
        {
          selector: "Property[key.name=/^(fontSize|lineHeight|letterSpacing)$/][value.type='Literal']",
          message: typeMessage,
        },
        {
          selector: "Property[key.name='fontFamily'][value.type='Literal']",
          message: typeMessage,
        },
        // ESLint keeps only the last list of a rule, so this one repeats what hermes.js restricts.
        ...largeInHermes,
      ],
    },
  },
];
