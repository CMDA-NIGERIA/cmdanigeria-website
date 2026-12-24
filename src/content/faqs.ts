import { CONTACT } from "@/lib/contact";

export interface Faq {
  question: string;
  answer: string;
  /** Shown in the shorter list on the home page. */
  home?: boolean;
}

const office = `the National Office on ${CONTACT.phone} or at ${CONTACT.email}`;

/**
 * Edit questions and answers here; the FAQ page and home page both read this
 * list. Answers that only point to the office are waiting for CMDA Nigeria's
 * official wording.
 */
export const faqs: Faq[] = [
  {
    question: "Who is eligible for membership?",
    answer:
      "CMDA Nigeria is a fellowship of Christian doctors, dentists, and medical and dental students. Students belong through the Students’ Arm, doctors and dentists through the Doctors’ Arm, and Nigerian Christian healthcare professionals living abroad through the Global Network.",
    home: true,
  },
  {
    question: "What are the benefits of being a member?",
    answer:
      "Members share fellowship with colleagues of the same faith, along with professional development, mentorship and leadership training, prayer and spiritual support, and opportunities to serve through medical missions and outreaches.",
    home: true,
  },
  {
    question: "What are the dues associated with being a member?",
    answer: `For the current dues, please contact ${office}.`,
  },
  {
    question: "Are the annual dues tax-deductible?",
    answer: `Please ask ${office} about this.`,
  },
  {
    question:
      "If I join mid-year, will my dues pay for one full year or just through the end of December?",
    answer: `Please check with ${office} before you pay.`,
  },
  {
    question: "Do I have to be a member to attend a CMDA conference?",
    answer: `This can differ from one event to another. See the Events page for what is coming up, and contact ${office} to ask about attending.`,
  },
  {
    question: "Do I have to be a member to participate in short-term mission trips?",
    answer: `Please contact ${office} to ask about joining an upcoming outreach.`,
  },
  {
    question: "I am a member but need to update my account information.",
    answer: `Send your name, your chapter and the details that have changed to ${CONTACT.email}, or call ${CONTACT.phone}.`,
    home: true,
  },
  {
    question: "How do I contact CMDA about my membership?",
    answer: `Call ${CONTACT.phone} or email ${CONTACT.email}. The National Office is open ${CONTACT.openHours}. Members abroad can call the Global Network on ${CONTACT.phoneGlobal}.`,
    home: true,
  },
];
