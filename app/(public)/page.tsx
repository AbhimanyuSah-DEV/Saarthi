import { Hero } from "@/components/landing/Hero";
import { HowSteps } from "@/components/landing/HowSteps";
import { Highlights } from "@/components/landing/Highlights";
import { Populations } from "@/components/landing/Populations";
import { Journey } from "@/components/landing/Journey";
import { Trust } from "@/components/landing/Trust";
import { FaqSection } from "@/components/landing/FaqSection";
import { FinalCta } from "@/components/landing/FinalCta";

export default function Landing() {
  return (
    <>
      <Hero />
      <HowSteps />
      <Highlights />
      <Populations />
      <Journey />
      <Trust />
      <FaqSection />
      <FinalCta />
    </>
  );
}
