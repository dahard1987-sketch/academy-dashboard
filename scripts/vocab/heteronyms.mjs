// 읽는 법이 둘 이상인 단어: 카드의 첫 뜻에 맞춘 [미국, 영국] 발음. 카드의 pron.ipa보다 먼저 쓴다.
// 단어장마다 첫 뜻의 품사가 달라 읽는 법이 갈리면 "단어|첫 뜻의 앞부분"으로 적고, 그것을 먼저 본다.
export const HETERONYMS = {
  associate: ["əˈsoʊʃieɪt", "əˈsəʊʃɪeɪt"], attribute: ["əˈtɹɪbjut", "əˈtɹɪbjuːt"], conduct: ["kənˈdʌkt", "kənˈdʌkt"],
  conflict: ["ˈkɑnflɪkt", "ˈkɒnflɪkt"], content: ["ˈkɑntɛnt", "ˈkɒntɛnt"], contract: ["ˈkɑntɹækt", "ˈkɒntɹækt"],
  contrast: ["ˈkɑntɹæst", "ˈkɒntɹɑːst"], decrease: ["dɪˈkɹis", "dɪˈkɹiːs"], desert: ["ˈdɛzɚt", "ˈdɛzət"],
  estimate: ["ˈɛstɪmeɪt", "ˈɛstɪmeɪt"], excuse: ["ɪkˈskjus", "ɪkˈskjuːs"], graduate: ["ˈɡɹædʒueɪt", "ˈɡɹædʒʊeɪt"],
  import: ["ɪmˈpɔɹt", "ɪmˈpɔːt"], increase: ["ɪnˈkɹis", "ɪnˈkɹiːs"], insult: ["ɪnˈsʌlt", "ɪnˈsʌlt"],
  lead: ["ˈlid", "ˈliːd"], live: ["ˈlɪv", "ˈlɪv"], minute: ["ˈmɪnɪt", "ˈmɪnɪt"], object: ["ˈɑbdʒɛkt", "ˈɒbdʒɛkt"],
  permit: ["pɚˈmɪt", "pəˈmɪt"], present: ["ˈpɹɛzənt", "ˈpɹɛzənt"], produce: ["pɹəˈdus", "pɹəˈdjuːs"],
  progress: ["ˈpɹɑɡɹɛs", "ˈpɹəʊɡɹɛs"], protest: ["pɹəˈtɛst", "pɹəˈtɛst"], record: ["ˈɹɛkɚd", "ˈɹɛkɔːd"],
  refuse: ["ɹɪˈfjuz", "ɹɪˈfjuːz"], row: ["ˈɹoʊ", "ˈɹəʊ"], separate: ["ˈsɛpəɹeɪt", "ˈsɛpəɹeɪt"],
  subject: ["ˈsʌbdʒɛkt", "ˈsʌbdʒɛkt"], survey: ["ˈsɝveɪ", "ˈsɜːveɪ"], suspect: ["səˈspɛkt", "səˈspɛkt"],
  tear: ["ˈtɪɹ", "ˈtɪə"], transfer: ["tɹænsˈfɝ", "tɹænsˈfɜː"], transport: ["tɹænsˈpɔɹt", "tɹænsˈpɔːt"],
  wound: ["ˈwund", "ˈwuːnd"],
  "advocate|옹호": ["ˈædvəkeɪt", "ˈædvəkeɪt"], "appropriate|적절": ["əˈpɹoʊpɹiət", "əˈpɹəʊpɹɪət"],
  "bow|고개": ["ˈbaʊ", "ˈbaʊ"], "compound|화합": ["ˈkɑmpaʊnd", "ˈkɒmpaʊnd"], "construct|건설": ["kənˈstɹʌkt", "kənˈstɹʌkt"],
  "content|만족": ["kənˈtɛnt", "kənˈtɛnt"], "contrast|대조[대비]하다": ["kənˈtɹæst", "kənˈtɹɑːst"], "convert|바꾸": ["kənˈvɝt", "kənˈvɜːt"],
  "coordinate|조직": ["koʊˈɔɹdɪneɪt", "kəʊˈɔːdɪneɪt"], "elaborate|정교": ["ɪˈlæbəɹət", "ɪˈlæbəɹət"], "export|수출하": ["ɪkˈspɔɹt", "ɪkˈspɔːt"],
  "abstract|추상": ["ˈæbstɹækt", "ˈæbstɹækt"], "combine|섞다": ["kəmˈbaɪn", "kəmˈbaɪn"], "convert|전환": ["kənˈvɝt", "kənˈvɜːt"],
  "coordinate|조정": ["koʊˈɔɹdɪneɪt", "kəʊˈɔːdɪneɪt"], "export|수출(품)": ["ˈɛkspɔɹt", "ˈɛkspɔːt"], "graduate|졸업생": ["ˈɡɹædʒuət", "ˈɡɹædʒʊət"],
  "import|수입(품)": ["ˈɪmpɔɹt", "ˈɪmpɔːt"], "insert|넣다": ["ɪnˈsɝt", "ɪnˈsɜːt"], "moderate|보통": ["ˈmɑdəɹət", "ˈmɒdəɹət"],
  "protest|항의,": ["ˈpɹoʊtɛst", "ˈpɹəʊtɛst"], "frequent|자주": ["ˈfɹikwənt", "ˈfɹiːkwənt"], "impact|영향": ["ˈɪmpækt", "ˈɪmpækt"], "recall|기억해": ["ɹɪˈkɔl", "ɹɪˈkɔːl"], "separate|각각": ["ˈsɛpɹət", "ˈsɛpɹət"],
  "protest|시위": ["ˈpɹoʊtɛst", "ˈpɹəʊtɛst"], "refund|환불": ["ˈɹifʌnd", "ˈɹiːfʌnd"], "reject|거절": ["ɹɪˈdʒɛkt", "ɹɪˈdʒɛkt"],
};

export const heteronym = (word, meaning = "") => {
  const k = Object.keys(HETERONYMS).find((x) => x.startsWith(`${word}|`) && meaning.startsWith(x.slice(word.length + 1)));
  return HETERONYMS[k ?? word];
};
