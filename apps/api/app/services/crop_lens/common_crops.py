"""Curated *identity-only* crop candidates for Indian farm onboarding.

These records intentionally have no quantitative model capability. The names are a
small offline editorial seed, not a bulk copy of AGROVOC's licensed labels.
Run scripts/verify_crop_taxonomy.py and manually review GBIF matches before
marking any record taxonomically verified. No remote network is needed at runtime.
IDs are assigned deterministically by the authoritative registry.
"""

COMMON_CROP_IDENTITIES: list[tuple[str, str, str, list[str]]] = [
    ("Rice", "Oryza sativa", "Poaceae", ["rice","paddy","dhan","chawal","arisi","धान","चावल","ಅಕ್ಕಿ"]),
    ("Tomato", "Solanum lycopersicum", "Solanaceae", ["tomato","tamatar","टमाटर","ಟೊಮ್ಯಾಟೊ"]),
    ("Potato", "Solanum tuberosum", "Solanaceae", ["potato","aloo","आलू","ಆಲೂಗಡ್ಡೆ"]),
    ("Onion", "Allium cepa", "Amaryllidaceae", ["onion","pyaz","pyaaz","प्याज","ಈರುಳ್ಳಿ"]),
    ("Groundnut", "Arachis hypogaea", "Fabaceae", ["groundnut","peanut","moongphali","मूंगफली","ಕಡಲೆಕಾಯಿ"]),
    ("Soybean", "Glycine max", "Fabaceae", ["soybean","soya","soya bean","सोयाबीन","ಸೋಯಾಬೀನ್"]),
    ("Sugarcane", "Saccharum officinarum", "Poaceae", ["sugarcane","ganna","गन्ना","ಕಬ್ಬು"]),
    ("Banana (Musa genus)", "Musa", "Musaceae", ["banana","kela","केला","ಬಾಳೆಹಣ್ಣು"]),
    ("Pigeon Pea (Arhar)", "Cajanus cajan", "Fabaceae", ["pigeon pea","arhar","toor","tur dal","अरहर","तूर","ತೊಗರಿ"]),
    ("Chilli Pepper (Capsicum annuum)", "Capsicum annuum", "Solanaceae", ["chilli","chili","chilli pepper","mirchi","मिर्च","ಮೆಣಸಿನಕಾಯಿ"]),
    ("Brinjal (Eggplant)", "Solanum melongena", "Solanaceae", ["brinjal","eggplant","aubergine","baingan","बैंगन","ಬದನೆಕಾಯಿ"]),
    ("Indian Mustard", "Brassica juncea", "Brassicaceae", ["indian mustard","brown mustard","rai","राई"]),
    ("White Mustard", "Sinapis alba", "Brassicaceae", ["white mustard","safed sarson"]),
    ("Oilseed Rape", "Brassica napus", "Brassicaceae", ["oilseed rape","brassica napus"]),
    ("Sorghum (Jowar)", "Sorghum bicolor", "Poaceae", ["sorghum","jowar","ज्वार"]),
    ("Barley", "Hordeum vulgare", "Poaceae", ["barley","jau","जौ"]),
    ("Lentil (Masoor)", "Lens culinaris", "Fabaceae", ["lentil","masoor","मसूर"]),
    ("Green Gram (Mung Bean)", "Vigna radiata", "Fabaceae", ["green gram","mung bean","moong","mung","मूंग","ಹೆಸರುಕಾಳು"]),
    ("Sunflower", "Helianthus annuus", "Asteraceae", ["sunflower","surajmukhi","सूरजमुखी","ಸೂರ್ಯಕಾಂತಿ"]),
    ("Sesame", "Sesamum indicum", "Pedaliaceae", ["sesame","til","gingelly","तिल","ಎಳ್ಳು"]),
    ("Coriander", "Coriandrum sativum", "Apiaceae", ["coriander","dhania","धनिया","ಕೊತ್ತಂಬರಿ"]),
    ("Cumin", "Cuminum cyminum", "Apiaceae", ["cumin","jeera","जीरा","ಜೀರಿಗೆ"]),
    ("Garlic", "Allium sativum", "Amaryllidaceae", ["garlic","lehsun","लहसुन","ಬೆಳ್ಳುಳ್ಳಿ"]),
    ("Cabbage", "Brassica oleracea var. capitata", "Brassicaceae", ["cabbage","patta gobhi","पत्तागोभी","ಎಲೆಕೋಸು"]),
    ("Cauliflower", "Brassica oleracea var. botrytis", "Brassicaceae", ["cauliflower","phool gobhi","फूलगोभी","ಹೂಕೋಸು"]),
    ("Papaya", "Carica papaya", "Caricaceae", ["papaya","papita","पपीता","ಪಪ್ಪಾಯಿ"]),
    ("Mango", "Mangifera indica", "Anacardiaceae", ["mango","aam","आम","ಮಾವು"]),
    ("Coconut", "Cocos nucifera", "Arecaceae", ["coconut","nariyal","नारियल","ತೆಂಗು"]),
    ("Cassava", "Manihot esculenta", "Euphorbiaceae", ["cassava","tapioca","ಮರಗೆಣಸು"]),
    ("Sweet Potato", "Ipomoea batatas", "Convolvulaceae", ["sweet potato","shakarkand","शकरकंद","ಸಿಹಿ ಗೆಣಸು"]),
    ("Coffee (Coffea genus)", "Coffea", "Rubiaceae", ["coffee","ಕಾಫಿ","कॉफी"]),
    ("Tea", "Camellia sinensis", "Theaceae", ["tea","chai","चाय"]),
    ("African Chilli (Capsicum frutescens)", "Capsicum frutescens", "Solanaceae", ["african chilli", "capsicum frutescens"]),
]
