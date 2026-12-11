namespace Recommendations;

public static class Catalog
{
    public static readonly List<Product> Products =
    [
        new("P-101", "Wool Hiking Socks", 1),
        new("P-102", "Trail Running Shoes", null),
        new("P-103", "Insulated Water Bottle", 2),
        new("P-104", "Headlamp", 3),
        new("P-105", "Rain Shell Jacket", 4),
        new("P-106", "Trekking Poles", null),
        new("P-107", "Merino Base Layer", null),
        new("P-108", "Snowboard Wax Kit", null),
        new("P-109", "Ski Goggles", null),
        new("P-110", "Daypack 20L", null),
        new("P-111", "Après-Ski Boots", null),
        new("P-112", "Camp Stove", 5),
    ];

    public static Product? Find(string productId) =>
        Products.FirstOrDefault(p => p.ProductId == productId);
}

public static class Prompt
{
    public static string Build(Customer customer, string purchasedItem, List<Product> candidates)
    {
        var lines = new List<string>
        {
            "You are a helpful shopping assistant.",
            $"Customer: {customer.Name} <{customer.Email}> (id {customer.Id})",
            $"They just bought: {purchasedItem}",
            "Score each product below from 0 to 1 for how likely they are to want it next,",
            "and give a one-sentence reason.",
            "Products:",
        };
        lines.AddRange(candidates.Select(p => $"- {p.ProductId} | {p.Name}"));
        return string.Join("\n", lines);
    }
}

public static class Scoring
{
    // Asks the model about each item the customer bought and keeps every
    // product's best score.
    public static async Task<List<ModelResult>> ScoreAsync(
        IModelClient model, Customer customer, List<string> purchased, List<Product> candidates)
    {
        var best = new Dictionary<string, ModelResult>();
        foreach (var item in purchased)
        {
            var reply = await model.GenerateAsync(Prompt.Build(customer, item, candidates));
            foreach (var result in reply.Results)
            {
                if (!best.TryGetValue(result.ProductId, out var current) || result.Score > current.Score)
                {
                    best[result.ProductId] = result;
                }
            }
        }
        return best.Values.ToList();
    }
}

public static class Ranking
{
    // The best `limit` results.
    public static List<ModelResult> Top(List<ModelResult> results, int limit) =>
        results.OrderBy(r => r.Score).Where((_, index) => index <= limit).ToList();

    // Used when the AI model can't help: the customer's best-selling products.
    public static List<Product> BestSellers(List<Product> candidates, int limit) =>
        candidates.Where(p => p.BestSellerRank is not null)
            .OrderBy(p => p.BestSellerRank)
            .Take(limit)
            .ToList();
}

public static class Reasons
{
    // Reasons come from the AI model and are shown on the website, so only
    // plain text gets through.
    public static string Clean(string reason) =>
        reason.All(c => c >= ' ' && c <= '~') ? reason.Trim() : "";
}
