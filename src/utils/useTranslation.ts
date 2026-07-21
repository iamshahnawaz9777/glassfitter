export const localizationDictionary = {
  en: {
    dashboard: "Fitter Dashboard",
    assembly: "Live Assembly Steps",
    configurator: "Template Configurator",
    warehouse: "Warehouse Store Hub",
    converters: "Quick Converters Grid",
    width: "Outer Width (W)",
    height: "Outer Height (H)",
    tolerance: "Apply 10mm Site Installation Tolerance Clearance?",
    calculate: "Calculate Sizing",
    shutterSpecs: "Shutter / Shutter Door Dimensions",
    glassSpecs: "Glass Cutting Dimensions",
    hardwareRequired: "Hardware Required List",
    editStep: "Edit Step",
    save: "Save Changes",
    uploadImage: "Upload Technical Sketch Image"
  },
  hi: {
    dashboard: "फ़िटर डैशबोर्ड",
    assembly: "लाइव असेंबली स्टेप्स",
    configurator: "विंडो टेम्पलेट कॉन्फिगरेटर",
    warehouse: "गोदाम स्टॉक हब",
    converters: "माप कनवर्टर ग्रिड",
    width: "बाहरी चौड़ाई (W)",
    height: "बाहरी ऊंचाई (H)",
    tolerance: "क्या 10mm साइट इंस्टॉलेशन टॉलरेंस क्लीयरेंस लागू करें?",
    calculate: "साइज की गणना करें",
    shutterSpecs: "शटर / स्लाइडर दरवाजा फ्रेम आकार",
    glassSpecs: "कांच काटने का सटीक आकार",
    hardwareRequired: "आवश्यक हार्डवेयर और पार्ट्स की सूची",
    editStep: "स्टेप संपादित करें",
    save: "बदलाव सुरक्षित करें",
    uploadImage: "तकनीकी स्केच इमेज अपलोड करें"
  }
} as const;

export type Language = 'en' | 'hi';
