import { Text } from "react-native";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

export function ShippingInfo() {
  return (
    <Accordion>
      <AccordionItem value="shipping" first>
        <AccordionTrigger>When will my order ship?</AccordionTrigger>
        <AccordionContent><Text>Orders ship within two business days.</Text></AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
