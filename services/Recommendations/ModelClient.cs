using System.Diagnostics;
using System.Net.Http.Headers;

namespace Recommendations;

public interface IModelClient
{
    Task<ModelReply> GenerateAsync(string prompt);
}

// Sends prompts to the AI model on port 8003.
public class ModelClient : IModelClient
{
    public static readonly ActivitySource Telemetry = new("Recommendations.Model");

    private readonly HttpClient _http;
    private readonly LlmSettings _settings;

    public ModelClient(HttpClient http, IConfiguration config)
    {
        _http = http;
        _settings = config.GetSection("Llm").Get<LlmSettings>() ?? new LlmSettings();
        _http.Timeout = TimeSpan.FromSeconds(30);
    }

    public async Task<ModelReply> GenerateAsync(string prompt)
    {
        using var activity = Telemetry.StartActivity($"chat {_settings.Model}", ActivityKind.Client);
        activity?.SetTag("gen_ai.operation.name", "chat");
        activity?.SetTag("gen_ai.request.model", _settings.Model);

        using var request = new HttpRequestMessage(HttpMethod.Post, _settings.Url)
        {
            Content = JsonContent.Create(new { model = _settings.Model, prompt }),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _settings.ApiKey);

        var response = await _http.SendAsync(request);
        response.EnsureSuccessStatusCode();
        var reply = await response.Content.ReadFromJsonAsync<ModelReply>()
            ?? throw new InvalidOperationException("The AI model sent an empty reply.");

        activity?.SetTag("gen_ai.response.model", reply.Model);
        activity?.SetTag("gen_ai.usage.input_tokens", reply.Usage?.InputTokens);
        activity?.SetTag("gen_ai.usage.output_tokens", reply.Usage?.OutputTokens);
        return reply;
    }
}
