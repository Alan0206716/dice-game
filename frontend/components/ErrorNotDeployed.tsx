export function errorNotDeployed(chainId: number | undefined) {
  return (
    <div className="mx-auto text-center">
      <h2 className="text-2xl font-bold mb-4 text-red-500">Contract Not Deployed</h2>
      <p className="text-gray-600 mb-4">
        DiceGame contract is not deployed on chain {chainId || "unknown"}.
      </p>
      <p className="text-gray-600">
        Please deploy the contract first:
      </p>
      <pre className="mt-4 p-4 bg-gray-100 rounded text-left">
        <code>npx hardhat deploy --network {chainId === 31337 ? "localhost" : "sepolia"}</code>
      </pre>
    </div>
  );
}
