
from agent.financial_agent import (
    create_financial_agent,
    ask_agent
)


def main():

    agent = create_financial_agent()

    history = []

    print("=" * 60)
    print("QUANTSHIFT - AI FINANCIAL ASSISTANT")
    print("=" * 60)

    print("\nType 'exit' to stop.")
    print("Type 'clear' to reset conversation.")

    while True:

        question = input("\nYou: ").strip()

        if question.lower() == "exit":
            break

        if question.lower() == "clear":
            history = []
            print("Conversation cleared.")
            continue

        if not question:
            continue

        try:

            answer, history = ask_agent(
                agent,
                question,
                history
            )

            print("\nQuantShift AI:")
            print(answer)

        except Exception as error:

            print("\nRequest failed:")
            print(type(error).__name__)
            print(str(error))


if __name__ == "__main__":
    main()
