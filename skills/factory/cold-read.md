# Cold read

The one reader text a Decision is read with before it is sent (`SKILL.md` § Asking a person,
rule 7). The bench runs the same text, so the reader it proves is the one the factory uses.

Give a fresh subagent the instruction below and the card as a person sees it (title, situation,
question, each option's label and description, the recommendation), and nothing else: no issue,
no timeline, no skill.

## The instruction

```text
You are a person who knows the product this card is about and works on it every day: its issues
and pull requests are familiar to you, and you know that agents do part of the work on it. You
have never seen the factory that wrote the card: its stages, its words and its rules mean nothing
to you.
Read only the card below and answer from it alone, in your own everyday words.

When the card uses a word as a name or a code that you could not explain to a colleague who uses
the product (a stage, a status, a tag, an abbreviation, an id), quote it and write next to it: the
card does not say what it means. An ordinary word in its ordinary sense is no such word, and a
detail the card leaves open (who exactly, which one) is no gap: say what you understand and go
on. Your answer for an option is "the card does not say" only when you cannot say what happens
after it (what the person gets, who acts next), including when that rests on a word you quoted.

1. What is being decided, in one sentence.
2. For each option, by its label: what happens after a person picks it (what they get, who does
   what next, what is not done).
3. Any two options whose results you cannot tell apart, even when their labels differ, or "none".
```

## The card passes when

The sender, or the bench's judge, holds what each option does and checks all three:

1. The reader, who knows the product and not the factory, says what is being decided, and it is
   the question the sender asked.
2. For every option, what the reader says happens next agrees with what `decisions.md` § Answer
   says that option does. An option fails when the reader cannot say what happens after it: its
   answer for that option is "the card does not say", or what happens rests on a word the reader
   quoted as unexplained. A detail the reader notes as missing while still saying what happens
   leaves the option passing, and so does a word the instruction gives the reader as familiar
   (an issue, a pull request, an agent that does part of the work), quoted or not.
3. The reader names no two options whose results it cannot tell apart, under question 3 or
   anywhere else in its answer. A pair it sets side by side and then tells apart, saying what
   each gives that the other does not, is no such pair; a pair it calls the same, nearly the
   same, or possibly the same fails.

A card that fails one is rewritten, as `SKILL.md` § Asking a person, rule 7, says.
